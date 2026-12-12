"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { checkRateLimit } from "@/lib/rate-limit";
import { parseBRLToCents } from "@/lib/money";
import { DomainError } from "@/lib/orders";
import { offerSchema, firstIssue } from "@/lib/validation";
import { formToObject, toFormError, type FormState } from "@/lib/form";

const OFFER_TTL_MS = 48 * 60 * 60 * 1000;
const MIN_OFFER_RATIO = 0.3;

export async function makeOfferAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const listingId = String(formData.get("listingId") ?? "");
  const user = await requireUser(`/anuncios/${listingId}`);

  const parsed = offerSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const amountCents = parseBRLToCents(parsed.data.amount);
  if (amountCents === null) return { error: "Informe um valor de oferta válido." };

  const limit = checkRateLimit(`offer:${user.id}`, 10, 60 * 60 * 1000);
  if (!limit.allowed) {
    return { error: "Você enviou muitas ofertas. Aguarde um pouco." };
  }

  const listing = await db.listing.findUnique({
    where: { id: listingId },
    select: {
      id: true,
      sellerId: true,
      priceCents: true,
      status: true,
      acceptsOffers: true,
    },
  });
  if (!listing) return { error: "Anúncio não encontrado." };
  if (listing.sellerId === user.id) {
    return { error: "Você não pode fazer oferta no próprio anúncio." };
  }
  if (listing.status !== "ACTIVE") {
    return { error: "Este anúncio não está disponível." };
  }
  if (!listing.acceptsOffers) {
    return { error: "Este vendedor não aceita ofertas neste anúncio." };
  }
  if (amountCents >= listing.priceCents) {
    return { error: "Sua oferta deve ser menor que o preço anunciado." };
  }
  if (amountCents < Math.floor(listing.priceCents * MIN_OFFER_RATIO)) {
    return { error: "Oferta muito baixa. Envie ao menos 30% do valor pedido." };
  }

  try {
    await db.offer.create({
      data: {
        listingId: listing.id,
        buyerId: user.id,
        sellerId: listing.sellerId,
        createdById: user.id,
        amountCents,
        message: parsed.data.message || null,
        expiresAt: new Date(Date.now() + OFFER_TTL_MS),
      },
    });
  } catch (error) {
    return toFormError(error);
  }

  revalidatePath(`/anuncios/${listing.id}`);
  revalidatePath("/painel");
  return { success: "Oferta enviada ao vendedor." };
}

export async function respondOfferAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const offerId = String(formData.get("offerId") ?? "");
  const decision = String(formData.get("decision") ?? "");
  const user = await requireUser("/painel");

  const offer = await db.offer.findUnique({ where: { id: offerId } });
  if (!offer) return { error: "Oferta não encontrada." };

  const isParticipant = offer.buyerId === user.id || offer.sellerId === user.id;
  if (!isParticipant) return { error: "Sem permissão para responder esta oferta." };
  if (offer.createdById === user.id) {
    return { error: "Aguarde a resposta da outra parte." };
  }
  if (offer.status !== "PENDING") {
    return { error: "Esta oferta já foi respondida." };
  }
  if (offer.expiresAt.getTime() < Date.now()) {
    return { error: "Esta oferta expirou." };
  }

  if (decision === "decline") {
    await db.offer.update({
      where: { id: offer.id },
      data: { status: "DECLINED" },
    });
    revalidatePath(`/anuncios/${offer.listingId}`);
    revalidatePath("/painel");
    return { success: "Oferta recusada." };
  }

  if (decision === "accept") {
    await db.offer.update({
      where: { id: offer.id },
      data: {
        status: "ACCEPTED",
        // Dá fôlego para o comprador finalizar o checkout.
        expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    revalidatePath(`/anuncios/${offer.listingId}`);
    revalidatePath("/painel");
    return {
      success:
        offer.buyerId === user.id
          ? "Oferta aceita. Finalize a compra no anúncio."
          : "Oferta aceita! O comprador foi liberado para finalizar.",
    };
  }

  if (decision === "counter") {
    const amountCents = parseBRLToCents(String(formData.get("amount") ?? ""));
    if (amountCents === null) return { error: "Informe um valor válido." };
    if (amountCents === offer.amountCents) {
      return { error: "A contraproposta precisa ter um valor diferente." };
    }
    if (amountCents < Math.floor(offer.amountCents * 0.3)) {
      return { error: "Contraproposta muito baixa." };
    }

    try {
      await db.$transaction([
        db.offer.update({
          where: { id: offer.id },
          data: { status: "COUNTERED" },
        }),
        db.offer.create({
          data: {
            listingId: offer.listingId,
            buyerId: offer.buyerId,
            sellerId: offer.sellerId,
            createdById: user.id,
            amountCents,
            message: String(formData.get("message") ?? "").slice(0, 500) || null,
            parentId: offer.id,
            expiresAt: new Date(Date.now() + OFFER_TTL_MS),
          },
        }),
      ]);
    } catch (error) {
      return toFormError(error);
    }

    revalidatePath(`/anuncios/${offer.listingId}`);
    revalidatePath("/painel");
    return { success: "Contraproposta enviada." };
  }

  throw new DomainError("Decisão inválida.");
}
