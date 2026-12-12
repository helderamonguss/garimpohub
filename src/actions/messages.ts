"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { redactContactInfo } from "@/lib/redact";
import { firstIssue, messageSchema } from "@/lib/validation";
import { formToObject, toFormError, type FormState } from "@/lib/form";

const CONTACT_UNLOCKED_STATUSES = [
  "RESERVED",
  "PAID",
  "SHIPPED",
  "DELIVERED",
  "COMPLETED",
] as const;

export async function startConversationAction(formData: FormData): Promise<void> {
  const listingId = String(formData.get("listingId") ?? "");
  const user = await requireUser(`/anuncios/${listingId}`);

  const listing = await db.listing.findUnique({
    where: { id: listingId },
    select: { id: true, sellerId: true, status: true },
  });
  if (!listing) redirect("/");
  if (listing.sellerId === user.id) {
    redirect(`/anuncios/${listing.id}?erro=Este+é+seu+anúncio`);
  }

  const conversation = await db.conversation.upsert({
    where: {
      listingId_buyerId: { listingId: listing.id, buyerId: user.id },
    },
    update: {},
    create: {
      listingId: listing.id,
      buyerId: user.id,
      sellerId: listing.sellerId,
    },
    select: { id: true },
  });

  redirect(`/mensagens/${conversation.id}`);
}

export async function sendMessageAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const conversationId = String(formData.get("conversationId") ?? "");
  const user = await requireUser(`/mensagens/${conversationId}`);

  const parsed = messageSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const limit = checkRateLimit(`message:${user.id}`, 20, 60 * 1000);
  if (!limit.allowed) {
    return { error: "Muitas mensagens em pouco tempo. Aguarde um instante." };
  }

  const conversation = await db.conversation.findUnique({
    where: { id: conversationId },
    select: {
      id: true,
      listingId: true,
      buyerId: true,
      sellerId: true,
      listing: { select: { status: true } },
    },
  });
  if (!conversation) return { error: "Conversa não encontrada." };
  if (conversation.buyerId !== user.id && conversation.sellerId !== user.id) {
    return { error: "Sem permissão para enviar mensagens nesta conversa." };
  }

  // Dados de contato só são liberados após reserva/pagamento do pedido.
  const unlockedOrder = await db.order.findFirst({
    where: {
      listingId: conversation.listingId,
      buyerId: conversation.buyerId,
      status: { in: [...CONTACT_UNLOCKED_STATUSES] },
    },
    select: { id: true },
  });

  const result = unlockedOrder
    ? { text: parsed.data.body, redacted: false }
    : redactContactInfo(parsed.data.body);

  try {
    await db.$transaction([
      db.message.create({
        data: {
          conversationId: conversation.id,
          senderId: user.id,
          body: result.text,
          redacted: result.redacted,
        },
      }),
      db.conversation.update({
        where: { id: conversation.id },
        data: { lastMessageAt: new Date() },
      }),
    ]);
  } catch (error) {
    return toFormError(error);
  }

  revalidatePath(`/mensagens/${conversation.id}`);
  revalidatePath("/painel");

  return result.redacted
    ? {
        success:
          "Mensagem enviada. Contatos externos ficam ocultos até o pedido ser reservado/pago.",
      }
    : { success: "Mensagem enviada." };
}
