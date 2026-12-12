"use server";

import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { firstIssue, reportSchema } from "@/lib/validation";
import { formToObject, toFormError, type FormState } from "@/lib/form";

export async function reportAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/");
  const parsed = reportSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const limit = checkRateLimit(`report:${user.id}`, 5, 60 * 60 * 1000);
  if (!limit.allowed) {
    return { error: "Muitas denúncias em pouco tempo. Aguarde." };
  }

  const { targetType, targetId, reason, details } = parsed.data;

  let targetListingId: string | null = null;
  let targetUserId: string | null = null;
  let targetMessageId: string | null = null;

  if (targetType === "LISTING") {
    const listing = await db.listing.findUnique({
      where: { id: targetId },
      select: { id: true, sellerId: true },
    });
    if (!listing) return { error: "Anúncio não encontrado." };
    if (listing.sellerId === user.id) {
      return { error: "Você não pode denunciar o próprio anúncio." };
    }
    targetListingId = listing.id;
    targetUserId = listing.sellerId;
  }

  if (targetType === "USER") {
    if (targetId === user.id) {
      return { error: "Você não pode denunciar a si mesmo." };
    }
    const target = await db.user.findUnique({
      where: { id: targetId },
      select: { id: true },
    });
    if (!target) return { error: "Usuário não encontrado." };
    targetUserId = target.id;
  }

  if (targetType === "MESSAGE") {
    const message = await db.message.findUnique({
      where: { id: targetId },
      select: { id: true, senderId: true },
    });
    if (!message) return { error: "Mensagem não encontrada." };
    if (message.senderId === user.id) {
      return { error: "Você não pode denunciar a própria mensagem." };
    }
    targetMessageId = message.id;
    targetUserId = message.senderId;
  }

  const recent = await db.report.findFirst({
    where: {
      reporterId: user.id,
      targetListingId,
      targetUserId,
      targetMessageId,
      createdAt: { gt: new Date(Date.now() - 24 * 60 * 60 * 1000) },
    },
    select: { id: true },
  });
  if (recent) {
    return {
      success:
        "Você já denunciou este conteúdo nas últimas 24h. Nossa equipe está analisando.",
    };
  }

  try {
    await db.report.create({
      data: {
        reporterId: user.id,
        targetType,
        targetListingId,
        targetUserId,
        targetMessageId,
        reason,
        details: details || null,
      },
    });
  } catch (error) {
    return toFormError(error);
  }

  return {
    success:
      "Denúncia registrada. Obrigado por ajudar a manter o GarimpoHub seguro.",
  };
}
