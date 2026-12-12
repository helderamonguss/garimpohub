import { randomBytes } from "node:crypto";
import { Prisma } from "@prisma/client";
import type {
  Fulfillment,
  Order,
  OrderStatus,
  PaymentMethod,
} from "@prisma/client";
import { db } from "@/lib/db";
import { calculateOrderTotals, quoteShippingCents } from "@/lib/fees";
import { canTransition, DomainError } from "@/lib/orders";
import { getPaymentProvider } from "@/lib/payments";
import { isValidUF } from "@/lib/validation";

const RESERVATION_MINUTES = 30;
const AUTO_COMPLETE_DAYS = 7;

function generateOrderCode(): string {
  const alphabet = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  const bytes = randomBytes(6);
  let code = "";
  for (const byte of bytes) code += alphabet[byte % 32];
  return `GH-${code}`;
}

async function runSerializable<T>(
  fn: (tx: Prisma.TransactionClient) => Promise<T>,
): Promise<T> {
  for (let attempt = 0; attempt < 3; attempt++) {
    try {
      return await db.$transaction(fn, {
        isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
        timeout: 15_000,
      });
    } catch (error) {
      if (
        error instanceof Prisma.PrismaClientKnownRequestError &&
        error.code === "P2034" &&
        attempt < 2
      ) {
        continue; // retry em conflito de serialização
      }
      throw error;
    }
  }
  throw new DomainError("Não foi possível concluir a operação. Tente novamente.", "CONFLICT");
}

async function restoreStock(
  tx: Prisma.TransactionClient,
  listingId: string,
  quantity: number,
) {
  const listing = await tx.listing.findUnique({
    where: { id: listingId },
    select: { status: true },
  });
  if (!listing) return;

  await tx.listing.update({
    where: { id: listingId },
    data: {
      quantity: { increment: quantity },
      ...(listing.status === "SOLD" ? { status: "ACTIVE" as const } : {}),
    },
  });
}

export interface CreateOrderInput {
  buyerId: string;
  listingId: string;
  quantity: number;
  fulfillment: Fulfillment;
  paymentMethod: PaymentMethod;
  offerId?: string | null;
  idempotencyKey: string;
  shipName?: string;
  shipCep?: string;
  shipStreet?: string;
  shipNumber?: string;
  shipComplement?: string;
  shipDistrict?: string;
  shipCity?: string;
  shipState?: string;
}

function requireShippingAddress(input: CreateOrderInput) {
  const required = [
    input.shipName,
    input.shipCep,
    input.shipStreet,
    input.shipNumber,
    input.shipDistrict,
    input.shipCity,
    input.shipState,
  ];
  if (required.some((value) => !value || value.trim().length === 0)) {
    throw new DomainError("Preencha o endereço completo para envio.");
  }
  if (!isValidUF(input.shipState ?? "")) {
    throw new DomainError("UF de entrega inválida.");
  }
  if (!/^\d{5}-?\d{3}$/.test(input.shipCep ?? "")) {
    throw new DomainError("CEP de entrega inválido.");
  }
}

export async function createOrder(
  input: CreateOrderInput,
): Promise<{ order: Order; created: boolean }> {
  if (!Number.isInteger(input.quantity) || input.quantity < 1 || input.quantity > 99) {
    throw new DomainError("Quantidade inválida.");
  }

  // Idempotência: duplo clique/retry não cria dois pedidos nem reserva 2x.
  const existing = await db.order.findUnique({
    where: { idempotencyKey: input.idempotencyKey },
  });
  if (existing) {
    if (existing.buyerId !== input.buyerId) {
      throw new DomainError("Chave de idempotência inválida.", "FORBIDDEN");
    }
    return { order: existing, created: false };
  }

  if (input.paymentMethod === "DIRECT" && input.fulfillment !== "PICKUP") {
    throw new DomainError(
      "Pagamento combinado com o vendedor exige retirada/entrega em mãos.",
    );
  }

  try {
    const order = await runSerializable(async (tx) => {
      const listing = await tx.listing.findUnique({
        where: { id: input.listingId },
        select: {
          id: true,
          sellerId: true,
          title: true,
          status: true,
          quantity: true,
          priceCents: true,
          acceptsOffers: true,
          acceptsPickup: true,
          acceptsShipping: true,
        },
      });

      if (!listing) throw new DomainError("Anúncio não encontrado.", "NOT_FOUND");
      if (listing.sellerId === input.buyerId) {
        throw new DomainError("Você não pode comprar o próprio anúncio.", "FORBIDDEN");
      }
      if (listing.status !== "ACTIVE") {
        throw new DomainError("Este anúncio não está disponível.", "CONFLICT");
      }
      if (input.quantity > listing.quantity) {
        throw new DomainError("Quantidade indisponível em estoque.", "CONFLICT");
      }
      if (input.fulfillment === "PICKUP" && !listing.acceptsPickup) {
        throw new DomainError("O vendedor não aceita retirada em mãos.");
      }
      if (input.fulfillment === "SHIPPING" && !listing.acceptsShipping) {
        throw new DomainError("O vendedor não oferece envio.");
      }
      if (input.fulfillment === "SHIPPING") requireShippingAddress(input);

      // Oferta aceita: preço negociado e uso único.
      let unitPriceCents = listing.priceCents;
      if (input.offerId) {
        if (!listing.acceptsOffers) {
          throw new DomainError("Este anúncio não aceita ofertas.");
        }
        if (input.quantity !== 1) {
          throw new DomainError("Ofertas valem para 1 unidade.");
        }
        const offer = await tx.offer.findUnique({ where: { id: input.offerId } });
        if (
          !offer ||
          offer.listingId !== listing.id ||
          offer.buyerId !== input.buyerId ||
          offer.sellerId !== listing.sellerId ||
          offer.status !== "ACCEPTED" ||
          offer.expiresAt.getTime() < Date.now()
        ) {
          throw new DomainError(
            "Esta oferta não está mais válida. Faça uma nova proposta.",
            "CONFLICT",
          );
        }
        const claimed = await tx.offer.updateMany({
          where: { id: offer.id, status: "ACCEPTED", expiresAt: { gt: new Date() } },
          data: { status: "USED" },
        });
        if (claimed.count !== 1) {
          throw new DomainError("Esta oferta já foi utilizada.", "CONFLICT");
        }
        unitPriceCents = offer.amountCents;
      }

      // Reserva atômica: impede venda dupla mesmo com checkouts simultâneos.
      const reserved = await tx.listing.updateMany({
        where: {
          id: listing.id,
          status: "ACTIVE",
          quantity: { gte: input.quantity },
        },
        data: { quantity: { decrement: input.quantity } },
      });
      if (reserved.count !== 1) {
        throw new DomainError(
          "Este item acabou de ser reservado por outra pessoa. Atualize a página.",
          "CONFLICT",
        );
      }

      const remaining = await tx.listing.findUniqueOrThrow({
        where: { id: listing.id },
        select: { quantity: true },
      });
      if (remaining.quantity === 0) {
        await tx.listing.update({
          where: { id: listing.id },
          data: { status: "SOLD" },
        });
      }

      const subtotalCents = unitPriceCents * input.quantity;
      const shippingCents =
        input.fulfillment === "PICKUP"
          ? 0
          : quoteShippingCents(input.shipState ?? "", subtotalCents);

      const totals = calculateOrderTotals(subtotalCents, shippingCents);
      const isDirect = input.paymentMethod === "DIRECT";
      const platformFeeCents = isDirect ? 0 : totals.platformFeeCents;
      const sellerNetCents = isDirect
        ? subtotalCents
        : subtotalCents + shippingCents - platformFeeCents;

      const created = await tx.order.create({
        data: {
          code: generateOrderCode(),
          listingId: listing.id,
          listingTitle: listing.title,
          buyerId: input.buyerId,
          sellerId: listing.sellerId,
          quantity: input.quantity,
          unitPriceCents,
          subtotalCents,
          shippingCents,
          platformFeeCents,
          sellerNetCents,
          totalCents: subtotalCents + shippingCents,
          fulfillment: input.fulfillment,
          paymentMethod: input.paymentMethod,
          status: isDirect ? "RESERVED" : "PENDING_PAYMENT",
          reservationExpiresAt: isDirect
            ? null
            : new Date(Date.now() + RESERVATION_MINUTES * 60_000),
          idempotencyKey: input.idempotencyKey,
          shipName: input.fulfillment === "SHIPPING" ? input.shipName : null,
          shipCep: input.fulfillment === "SHIPPING" ? input.shipCep : null,
          shipStreet: input.fulfillment === "SHIPPING" ? input.shipStreet : null,
          shipNumber: input.fulfillment === "SHIPPING" ? input.shipNumber : null,
          shipComplement:
            input.fulfillment === "SHIPPING" ? input.shipComplement || null : null,
          shipDistrict:
            input.fulfillment === "SHIPPING" ? input.shipDistrict : null,
          shipCity: input.fulfillment === "SHIPPING" ? input.shipCity : null,
          shipState: input.fulfillment === "SHIPPING" ? input.shipState : null,
        },
      });

      if (!isDirect) {
        await tx.payment.create({
          data: {
            orderId: created.id,
            method: input.paymentMethod,
            amountCents: created.totalCents,
            provider: getPaymentProvider().name,
          },
        });
      }

      return created;
    });

    return { order, created: true };
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      const duplicate = await db.order.findUnique({
        where: { idempotencyKey: input.idempotencyKey },
      });
      if (duplicate && duplicate.buyerId === input.buyerId) {
        return { order: duplicate, created: false };
      }
    }
    throw error;
  }
}

export async function payOrder(orderId: string, buyerId: string): Promise<Order> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { buyer: { select: { email: true } }, payment: true },
  });
  if (!order) throw new DomainError("Pedido não encontrado.", "NOT_FOUND");
  if (order.buyerId !== buyerId) {
    throw new DomainError("Apenas o comprador pode pagar este pedido.", "FORBIDDEN");
  }
  if (order.status === "PAID" || order.status === "SHIPPED" || order.status === "COMPLETED") {
    return order; // idempotente
  }
  if (order.status !== "PENDING_PAYMENT") {
    throw new DomainError("Este pedido não está aguardando pagamento.", "CONFLICT");
  }
  if (
    order.reservationExpiresAt &&
    order.reservationExpiresAt.getTime() < Date.now()
  ) {
    throw new DomainError(
      "A reserva expirou. Cancele e tente comprar novamente.",
      "CONFLICT",
    );
  }
  if (order.paymentMethod === "DIRECT" || !order.payment) {
    throw new DomainError("Pedido combinado não possui pagamento na plataforma.");
  }

  const charge = await getPaymentProvider().charge({
    orderId: order.id,
    amountCents: order.totalCents,
    method: order.paymentMethod === "CARD" ? "CARD" : "PIX",
    buyerEmail: order.buyer.email,
  });

  await db.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: order.id, status: "PENDING_PAYMENT" },
      data: { status: "PAID", paidAt: new Date(), reservationExpiresAt: null },
    });
    if (updated.count !== 1) {
      throw new DomainError("O pedido mudou de status. Atualize a página.", "CONFLICT");
    }
    await tx.payment.update({
      where: { orderId: order.id },
      data: {
        status: "PAID",
        provider: charge.provider,
        providerRef: charge.providerRef,
      },
    });
  });

  return db.order.findUniqueOrThrow({ where: { id: order.id } });
}

export async function cancelOrder(
  orderId: string,
  actorId: string,
  reason = "Cancelado pelo usuário",
): Promise<Order> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { payment: true },
  });
  if (!order) throw new DomainError("Pedido não encontrado.", "NOT_FOUND");

  const user = await db.user.findUnique({
    where: { id: actorId },
    select: { role: true },
  });
  const isParticipant = order.buyerId === actorId || order.sellerId === actorId;
  if (!isParticipant && user?.role !== "ADMIN") {
    throw new DomainError("Sem permissão para cancelar este pedido.", "FORBIDDEN");
  }
  if (!["PENDING_PAYMENT", "RESERVED", "PAID"].includes(order.status)) {
    throw new DomainError(
      "Este pedido já foi enviado. Abra uma disputa para tratar o problema.",
      "CONFLICT",
    );
  }

  if (order.payment?.status === "PAID" && order.payment.providerRef) {
    await getPaymentProvider().refund(order.payment.providerRef);
  }

  await db.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data: {
        status: "CANCELLED",
        cancelledAt: new Date(),
        cancelReason: reason.slice(0, 280),
      },
    });
    if (updated.count !== 1) {
      throw new DomainError("O pedido mudou de status. Atualize a página.", "CONFLICT");
    }
    await restoreStock(tx, order.listingId, order.quantity);
    if (order.payment) {
      await tx.payment.update({
        where: { orderId: order.id },
        data: {
          status: order.payment.status === "PAID" ? "REFUNDED" : "FAILED",
        },
      });
    }
  });

  return db.order.findUniqueOrThrow({ where: { id: order.id } });
}

export async function shipOrder(
  orderId: string,
  sellerId: string,
  trackingCode: string,
): Promise<Order> {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) throw new DomainError("Pedido não encontrado.", "NOT_FOUND");
  if (order.sellerId !== sellerId) {
    throw new DomainError("Apenas o vendedor pode marcar como enviado.", "FORBIDDEN");
  }
  if (order.fulfillment !== "SHIPPING") {
    throw new DomainError("Este pedido é de retirada em mãos.");
  }
  if (order.status !== "PAID" || !canTransition(order.status, "SHIPPED")) {
    throw new DomainError("O pedido precisa estar pago para ser enviado.", "CONFLICT");
  }
  const tracking = trackingCode.trim();
  if (tracking.length < 4 || tracking.length > 80) {
    throw new DomainError("Informe um código de rastreio válido.");
  }

  const updated = await db.order.updateMany({
    where: { id: order.id, status: "PAID" },
    data: { status: "SHIPPED", shippedAt: new Date(), trackingCode: tracking },
  });
  if (updated.count !== 1) {
    throw new DomainError("O pedido mudou de status. Atualize a página.", "CONFLICT");
  }
  return db.order.findUniqueOrThrow({ where: { id: order.id } });
}

export async function confirmDelivery(
  orderId: string,
  buyerId: string,
): Promise<Order> {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) throw new DomainError("Pedido não encontrado.", "NOT_FOUND");
  if (order.buyerId !== buyerId) {
    throw new DomainError("Apenas o comprador confirma o recebimento.", "FORBIDDEN");
  }

  const allowed =
    order.status === "SHIPPED" ||
    (order.status === "PAID" && order.fulfillment === "PICKUP");
  if (!allowed) {
    throw new DomainError(
      "Este pedido não pode ser marcado como entregue agora.",
      "CONFLICT",
    );
  }

  const updated = await db.order.updateMany({
    where: { id: order.id, status: order.status },
    data: { status: "DELIVERED", deliveredAt: new Date() },
  });
  if (updated.count !== 1) {
    throw new DomainError("O pedido mudou de status. Atualize a página.", "CONFLICT");
  }
  return db.order.findUniqueOrThrow({ where: { id: order.id } });
}

/** Libera a custódia (pedido entregue) ou conclui um pedido "combinar". */
export async function completeOrder(
  orderId: string,
  buyerId: string,
): Promise<Order> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { payment: true },
  });
  if (!order) throw new DomainError("Pedido não encontrado.", "NOT_FOUND");
  if (order.buyerId !== buyerId) {
    throw new DomainError("Apenas o comprador pode concluir o pedido.", "FORBIDDEN");
  }

  const canComplete =
    order.status === "DELIVERED" ||
    (order.status === "RESERVED" && order.paymentMethod === "DIRECT");
  if (!canComplete) {
    throw new DomainError("Confirme o recebimento antes de concluir.", "CONFLICT");
  }

  await db.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data: { status: "COMPLETED", completedAt: new Date() },
    });
    if (updated.count !== 1) {
      throw new DomainError("O pedido mudou de status. Atualize a página.", "CONFLICT");
    }
    if (order.payment?.status === "PAID") {
      await tx.payment.update({
        where: { orderId: order.id },
        data: { status: "RELEASED", escrowReleasedAt: new Date() },
      });
    }
  });

  if (order.payment?.providerRef) {
    await getPaymentProvider().release(order.payment.providerRef);
  }

  return db.order.findUniqueOrThrow({ where: { id: order.id } });
}

export async function openDispute(
  orderId: string,
  actorId: string,
  reason: string,
  details: string,
): Promise<Order> {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) throw new DomainError("Pedido não encontrado.", "NOT_FOUND");
  if (order.buyerId !== actorId && order.sellerId !== actorId) {
    throw new DomainError("Sem permissão para abrir disputa.", "FORBIDDEN");
  }
  if (!["PAID", "SHIPPED", "DELIVERED", "RESERVED"].includes(order.status)) {
    throw new DomainError(
      "Disputas só podem ser abertas após o pagamento/reserva.",
      "CONFLICT",
    );
  }

  const existing = await db.dispute.findUnique({ where: { orderId } });
  if (existing) throw new DomainError("Já existe uma disputa para este pedido.", "CONFLICT");

  await db.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: order.id, status: order.status },
      data: { status: "DISPUTED" },
    });
    if (updated.count !== 1) {
      throw new DomainError("O pedido mudou de status. Atualize a página.", "CONFLICT");
    }
    await tx.dispute.create({
      data: {
        orderId: order.id,
        openedById: actorId,
        reason: reason.slice(0, 160),
        details: details.slice(0, 2000),
      },
    });
  });

  return db.order.findUniqueOrThrow({ where: { id: order.id } });
}

export async function resolveDispute(
  orderId: string,
  adminId: string,
  resolution: "BUYER" | "SELLER",
  note: string,
): Promise<Order> {
  const admin = await db.user.findUnique({
    where: { id: adminId },
    select: { role: true },
  });
  if (admin?.role !== "ADMIN") {
    throw new DomainError("Apenas administradores resolvem disputas.", "FORBIDDEN");
  }

  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { payment: true, dispute: true },
  });
  if (!order || !order.dispute) {
    throw new DomainError("Disputa não encontrada.", "NOT_FOUND");
  }
  if (order.status !== "DISPUTED") {
    throw new DomainError("Esta disputa já foi resolvida.", "CONFLICT");
  }

  if (resolution === "BUYER" && order.payment?.status === "PAID" && order.payment.providerRef) {
    await getPaymentProvider().refund(order.payment.providerRef);
  }

  const nextStatus: OrderStatus = resolution === "BUYER" ? "REFUNDED" : "COMPLETED";

  await db.$transaction(async (tx) => {
    const updated = await tx.order.updateMany({
      where: { id: order.id, status: "DISPUTED" },
      data: {
        status: nextStatus,
        completedAt: resolution === "SELLER" ? new Date() : undefined,
      },
    });
    if (updated.count !== 1) {
      throw new DomainError("O pedido mudou de status. Atualize a página.", "CONFLICT");
    }
    await tx.dispute.update({
      where: { orderId: order.id },
      data: {
        status: resolution === "BUYER" ? "RESOLVED_BUYER" : "RESOLVED_SELLER",
        resolution: note.slice(0, 1000),
        resolvedAt: new Date(),
      },
    });
    if (order.payment) {
      await tx.payment.update({
        where: { orderId: order.id },
        data:
          resolution === "BUYER"
            ? { status: order.payment.status === "PAID" ? "REFUNDED" : order.payment.status }
            : {
                status: order.payment.status === "PAID" ? "RELEASED" : order.payment.status,
                escrowReleasedAt:
                  order.payment.status === "PAID" ? new Date() : undefined,
              },
      });
    }
  });

  return db.order.findUniqueOrThrow({ where: { id: order.id } });
}

/** Cancela reservas de pagamento vencidas e devolve o estoque. */
export async function expireStaleOrders(): Promise<number> {
  const stale = await db.order.findMany({
    where: {
      status: "PENDING_PAYMENT",
      reservationExpiresAt: { lt: new Date() },
    },
    select: { id: true, listingId: true, quantity: true },
    take: 100,
  });

  let cancelled = 0;
  for (const order of stale) {
    try {
      await db.$transaction(async (tx) => {
        const updated = await tx.order.updateMany({
          where: { id: order.id, status: "PENDING_PAYMENT" },
          data: {
            status: "CANCELLED",
            cancelledAt: new Date(),
            cancelReason: "Reserva expirada por falta de pagamento",
          },
        });
        if (updated.count !== 1) return;
        await restoreStock(tx, order.listingId, order.quantity);
        await tx.payment.updateMany({
          where: { orderId: order.id, status: "PENDING" },
          data: { status: "FAILED" },
        });
        cancelled++;
      });
    } catch (error) {
      console.error(`Falha ao expirar pedido ${order.id}`, error);
    }
  }
  return cancelled;
}

/** Conclui automaticamente entregas confirmadas há mais de 7 dias. */
export async function autoCompleteDelivered(): Promise<number> {
  const cutoff = new Date(Date.now() - AUTO_COMPLETE_DAYS * 24 * 60 * 60 * 1000);
  const orders = await db.order.findMany({
    where: { status: "DELIVERED", deliveredAt: { lt: cutoff } },
    select: { id: true, payment: { select: { providerRef: true, status: true } } },
    take: 100,
  });

  let completed = 0;
  for (const order of orders) {
    const updated = await db.$transaction(async (tx) => {
      const result = await tx.order.updateMany({
        where: { id: order.id, status: "DELIVERED" },
        data: { status: "COMPLETED", completedAt: new Date() },
      });
      if (result.count !== 1) return false;
      await tx.payment.updateMany({
        where: { orderId: order.id, status: "PAID" },
        data: { status: "RELEASED", escrowReleasedAt: new Date() },
      });
      return true;
    });

    if (updated) {
      completed++;
      if (order.payment?.providerRef) {
        await getPaymentProvider().release(order.payment.providerRef);
      }
    }
  }
  return completed;
}
