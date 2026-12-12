import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Handshake,
  MapPin,
  MessageCircle,
  Package,
  QrCode,
  Truck,
} from "lucide-react";
import type { PaymentMethod } from "@prisma/client";
import { db } from "@/lib/db";
import { getSessionUser, requireUser } from "@/lib/auth";
import { formatBRL, formatDateTime } from "@/lib/money";
import { ORDER_STATUS_LABEL } from "@/lib/orders";
import { startConversationAction } from "@/actions/messages";
import {
  completeOrderAction,
  confirmDeliveryAction,
  payOrderAction,
} from "@/actions/orders";
import { CancelOrderForm } from "@/components/cancel-order-form";
import { DisputeForm } from "@/components/dispute-form";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { ReportForm } from "@/components/report-form";
import { ResolveDisputeForm } from "@/components/resolve-dispute-form";
import { ReviewForm } from "@/components/review-form";
import { ShipOrderForm } from "@/components/ship-order-form";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Avatar, Badge } from "@/components/ui";

export const metadata: Metadata = { title: "Detalhes do pedido" };
export const dynamic = "force-dynamic";

const PAYMENT_METHOD_LABEL: Record<PaymentMethod, string> = {
  PIX: "Pix",
  CARD: "Cartão de crédito",
  DIRECT: "Combinado fora da plataforma",
};

const PAYMENT_STATUS_LABEL = {
  PENDING: "Aguardando pagamento",
  PAID: "Pago — em custódia",
  RELEASED: "Repassado ao vendedor",
  REFUNDED: "Reembolsado",
  FAILED: "Falhou / cancelado",
} as const;

export default async function OrderPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ ok?: string; erro?: string }>;
}) {
  const { id } = await params;
  const { ok, erro } = await searchParams;

  const sessionUser = await getSessionUser();
  const user = sessionUser ?? (await requireUser(`/pedidos/${id}`));

  const order = await db.order.findUnique({
    where: { id },
    include: {
      listing: { select: { id: true, images: { take: 1 } } },
      buyer: { select: { id: true, name: true, ratingAvg: true, ratingCount: true } },
      seller: { select: { id: true, name: true, ratingAvg: true, ratingCount: true } },
      payment: true,
      dispute: true,
      reviews: {
        include: { author: { select: { id: true, name: true } } },
        orderBy: { createdAt: "asc" },
      },
    },
  });

  if (!order) notFound();
  const isBuyer = order.buyerId === user.id;
  const isSeller = order.sellerId === user.id;
  const isAdmin = user.role === "ADMIN";
  if (!isBuyer && !isSeller && !isAdmin) notFound();

  const counterpart = isBuyer ? order.seller : order.buyer;
  const conversation = await db.conversation.findUnique({
    where: {
      listingId_buyerId: { listingId: order.listingId, buyerId: order.buyerId },
    },
    select: { id: true },
  });

  const ownReview = order.reviews.find((review) => review.authorId === user.id);
  const otherReview = order.reviews.find((review) => review.authorId !== user.id);

  const canPay =
    isBuyer &&
    order.status === "PENDING_PAYMENT" &&
    order.paymentMethod !== "DIRECT";
  const canCancel =
    (isBuyer || isSeller) &&
    ["PENDING_PAYMENT", "RESERVED", "PAID"].includes(order.status);
  const canShip =
    isSeller && order.status === "PAID" && order.fulfillment === "SHIPPING";
  const canConfirmDelivery =
    isBuyer &&
    (order.status === "SHIPPED" ||
      (order.status === "PAID" && order.fulfillment === "PICKUP"));
  const canComplete =
    isBuyer &&
    (order.status === "DELIVERED" ||
      (order.status === "RESERVED" && order.paymentMethod === "DIRECT"));
  const canDispute =
    (isBuyer || isSeller) &&
    ["PAID", "SHIPPED", "DELIVERED", "RESERVED"].includes(order.status) &&
    !order.dispute;
  const canReview =
    order.status === "COMPLETED" && (isBuyer || isSeller) && !ownReview;
  const canResolveDispute = isAdmin && order.status === "DISPUTED";

  const hints: string[] = [];
  if (order.status === "PENDING_PAYMENT") {
    hints.push(
      isBuyer
        ? "Finalize o pagamento para o vendedor reservar o item. A reserva expira em 30 minutos."
        : "Aguardando o pagamento do comprador. O item está reservado.",
    );
  }
  if (order.status === "RESERVED") {
    hints.push(
      "Pedido combinado: usem o chat para acertar local, horário e pagamento. Depois o comprador conclui a compra.",
    );
  }
  if (order.status === "PAID") {
    hints.push(
      isSeller
        ? order.fulfillment === "SHIPPING"
          ? "O valor está em custódia. Envie o item e informe o código de rastreio."
          : "O valor está em custódia. Combine a retirada com o comprador."
        : "Pagamento aprovado e em custódia. O vendedor prepara a entrega.",
    );
  }
  if (order.status === "SHIPPED") {
    hints.push(
      isBuyer
        ? "Confirme o recebimento depois de conferir o item."
        : "Aguardando o comprador confirmar o recebimento.",
    );
  }
  if (order.status === "DELIVERED") {
    hints.push(
      isBuyer
        ? "Se estiver tudo certo, conclua o pedido para liberar o repasse. Se não, abra uma disputa."
        : "O comprador confirmou o recebimento. O repasse é liberado na conclusão (ou em até 7 dias).",
    );
  }
  if (order.status === "COMPLETED") {
    hints.push("Pedido concluído. Avalie a outra parte para fortalecer a reputação.");
  }
  if (order.status === "DISPUTED") {
    hints.push(
      "Disputa em análise. O valor permanece em custódia até a resolução.",
    );
  }

  const events = [
    { label: "Pedido criado", at: order.createdAt },
    order.paidAt
      ? { label: "Pagamento aprovado", at: order.paidAt }
      : order.paymentMethod === "DIRECT"
        ? { label: "Item reservado", at: order.createdAt }
        : null,
    order.shippedAt ? { label: "Enviado", at: order.shippedAt } : null,
    order.deliveredAt ? { label: "Recebimento confirmado", at: order.deliveredAt } : null,
    order.completedAt ? { label: "Pedido concluído", at: order.completedAt } : null,
    order.cancelledAt ? { label: "Cancelado", at: order.cancelledAt } : null,
  ].filter((event): event is { label: string; at: Date } => Boolean(event));

  return (
    <div className="container-page py-9">
      <Link
        href="/painel?tab=orders"
        className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-clay"
      >
        <ArrowLeft className="size-3.5" /> Voltar aos pedidos
      </Link>

      <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay">
            Pedido {order.code}
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
            {order.listingTitle}
          </h1>
          <p className="mt-1 text-xs text-muted">
            Criado em {formatDateTime(order.createdAt)} ·{" "}
            {isSeller ? `Comprador: ${order.buyer.name}` : `Vendedor: ${order.seller.name}`}
          </p>
        </div>
        <OrderStatusBadge status={order.status} />
      </div>

      {(ok || erro) && (
        <div className="mt-5">
          <Alert tone={erro ? "error" : "success"}>{erro ?? ok}</Alert>
        </div>
      )}

      <div className="mt-6 grid gap-7 lg:grid-cols-[minmax(0,1fr)_360px]">
        <div className="space-y-5">
          {hints.length > 0 ? (
            <div className="rounded-2xl border border-clay/20 bg-clay-soft/50 px-4 py-3 text-sm text-clay-dark">
              {hints.map((hint) => (
                <p key={hint} className="flex items-start gap-2">
                  <AlertTriangle className="mt-0.5 size-4 shrink-0" />
                  {hint}
                </p>
              ))}
            </div>
          ) : null}

          <section className="surface p-5">
            <h2 className="font-display text-xl font-semibold">Item</h2>
            <div className="mt-3 flex gap-4">
              <div className="relative size-24 shrink-0 overflow-hidden rounded-xl border border-line bg-clay-soft/30">
                {order.listing.images[0] ? (
                  <Image
                    src={order.listing.images[0].url}
                    alt={order.listingTitle}
                    fill
                    sizes="96px"
                    className="object-cover"
                  />
                ) : null}
              </div>
              <div className="min-w-0 flex-1">
                <Link
                  href={`/anuncios/${order.listing.id}`}
                  className="font-medium hover:text-clay"
                >
                  {order.listingTitle}
                </Link>
                <p className="mt-1 text-sm text-muted">
                  {order.quantity} × {formatBRL(order.unitPriceCents)}
                </p>
                <div className="mt-2 flex flex-wrap gap-2 text-[11px]">
                  <Badge className="bg-sand text-muted ring-line">
                    {order.fulfillment === "SHIPPING" ? "Envio" : "Retirada em mãos"}
                  </Badge>
                  <Badge className="bg-sand text-muted ring-line">
                    {PAYMENT_METHOD_LABEL[order.paymentMethod]}
                  </Badge>
                </div>
              </div>
            </div>
          </section>

          <section className="surface p-5">
            <h2 className="font-display text-xl font-semibold">Entrega</h2>
            {order.fulfillment === "SHIPPING" ? (
              <div className="mt-3 space-y-1.5 text-sm text-muted">
                <p className="font-medium text-ink">{order.shipName}</p>
                <p>
                  {order.shipStreet}, {order.shipNumber}
                  {order.shipComplement ? ` — ${order.shipComplement}` : ""}
                </p>
                <p>
                  {order.shipDistrict} · {order.shipCity} — {order.shipState}
                </p>
                <p>CEP {order.shipCep}</p>
                {order.trackingCode ? (
                  <p className="mt-2 inline-flex items-center gap-2 rounded-lg bg-sand px-3 py-2 text-xs font-semibold text-ink">
                    <Truck className="size-4 text-moss" />
                    Rastreio: {order.trackingCode}
                  </p>
                ) : (
                  <p className="mt-2 text-xs">Rastreio ainda não informado.</p>
                )}
              </div>
            ) : (
              <p className="mt-3 flex items-start gap-2 text-sm text-muted">
                <MapPin className="mt-0.5 size-4 shrink-0" />
                Retirada em mãos. Combine local e horário pelo chat. Nunca faça
                pagamentos fora da plataforma quando a compra for protegida.
              </p>
            )}
          </section>

          <section className="surface p-5">
            <h2 className="font-display text-xl font-semibold">Pagamento</h2>
            <dl className="mt-3 grid gap-3 text-sm sm:grid-cols-2">
              <div className="rounded-xl bg-sand/70 px-3.5 py-3">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                  Forma
                </dt>
                <dd className="mt-0.5 font-medium">
                  {PAYMENT_METHOD_LABEL[order.paymentMethod]}
                </dd>
              </div>
              <div className="rounded-xl bg-sand/70 px-3.5 py-3">
                <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                  Situação
                </dt>
                <dd className="mt-0.5 font-medium">
                  {order.payment
                    ? PAYMENT_STATUS_LABEL[order.payment.status]
                    : "Sem pagamento na plataforma"}
                </dd>
              </div>
            </dl>
            {order.payment?.providerRef ? (
              <p className="mt-2 text-[10px] text-muted">
                Referência do provedor: {order.payment.providerRef}
              </p>
            ) : null}
          </section>

          <section className="surface p-5">
            <h2 className="font-display text-xl font-semibold">Conversa</h2>
            <div className="mt-3 flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <Avatar name={counterpart.name} size={40} />
                <div>
                  <Link
                    href={`/vendedores/${counterpart.id}`}
                    className="text-sm font-semibold hover:text-clay"
                  >
                    {counterpart.name}
                  </Link>
                  <p className="text-[11px] text-muted">
                    {isBuyer ? "Vendedor" : "Comprador"} ·{" "}
                    {counterpart.ratingCount > 0
                      ? `${counterpart.ratingAvg.toFixed(1)} de 5`
                      : "sem avaliações"}
                  </p>
                </div>
              </div>
              {conversation ? (
                <Link
                  href={`/mensagens/${conversation.id}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-paper px-4 py-2 text-xs font-semibold hover:border-clay hover:text-clay"
                >
                  <MessageCircle className="size-4" /> Abrir conversa
                </Link>
              ) : (
                <form action={startConversationAction}>
                  <input type="hidden" name="listingId" value={order.listingId} />
                  <SubmitButton
                    className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-paper px-4 py-2 text-xs font-semibold hover:border-clay hover:text-clay disabled:opacity-60"
                    pendingText="Abrindo..."
                  >
                    <MessageCircle className="size-4" /> Iniciar conversa
                  </SubmitButton>
                </form>
              )}
            </div>
            <p className="mt-3 text-[11px] leading-relaxed text-muted">
              Contatos externos continuam ocultos no chat até o pedido estar
              reservado ou pago. Use o chat da plataforma para registrar o combinado.
            </p>
            <div className="mt-2">
              <ReportForm
                targetType="USER"
                targetId={counterpart.id}
                label="Denunciar esta pessoa"
              />
            </div>
          </section>

          <section className="surface p-5">
            <h2 className="font-display text-xl font-semibold">Histórico</h2>
            <ol className="mt-3 space-y-3">
              {events.map((event) => (
                <li key={event.label} className="flex gap-3 text-sm">
                  <CheckCircle2 className="mt-0.5 size-4 shrink-0 text-moss" />
                  <div>
                    <p className="font-medium">{event.label}</p>
                    <p className="text-xs text-muted">{formatDateTime(event.at)}</p>
                  </div>
                </li>
              ))}
            </ol>
            {order.cancelReason ? (
              <p className="mt-3 rounded-lg bg-red-50 px-3 py-2 text-xs text-red-800">
                Motivo do cancelamento: {order.cancelReason}
              </p>
            ) : null}
          </section>

          {order.dispute ? (
            <section className="rounded-2xl border border-red-200 bg-red-50/60 p-5">
              <h2 className="inline-flex items-center gap-2 font-display text-xl font-semibold text-red-900">
                <AlertTriangle className="size-5" /> Disputa
              </h2>
              <p className="mt-2 text-sm font-medium text-red-900">{order.dispute.reason}</p>
              <p className="mt-1 whitespace-pre-line text-sm text-red-900/80">
                {order.dispute.details}
              </p>
              <p className="mt-2 text-[11px] text-red-900/70">
                Aberta em {formatDateTime(order.dispute.createdAt)} · status{" "}
                {order.dispute.status}
              </p>
              {order.dispute.resolution ? (
                <p className="mt-2 rounded-lg bg-paper px-3 py-2 text-xs text-ink">
                  Resolução: {order.dispute.resolution}
                </p>
              ) : null}
              {canResolveDispute ? (
                <div className="mt-3">
                  <ResolveDisputeForm orderId={order.id} />
                </div>
              ) : null}
            </section>
          ) : null}
        </div>

        <aside>
          <div className="surface sticky top-24 p-5">
            <h2 className="font-display text-xl font-semibold">Resumo</h2>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Subtotal</dt>
                <dd>{formatBRL(order.subtotalCents)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt className="text-muted">Frete</dt>
                <dd>
                  {order.shippingCents === 0 ? "—" : formatBRL(order.shippingCents)}
                </dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-line pt-2 text-base font-semibold">
                <dt>Total</dt>
                <dd className="font-display text-xl">{formatBRL(order.totalCents)}</dd>
              </div>
              {isSeller || isAdmin ? (
                <>
                  <div className="flex justify-between gap-3 pt-1 text-xs text-muted">
                    <dt>Comissão GarimpoHub</dt>
                    <dd>- {formatBRL(order.platformFeeCents)}</dd>
                  </div>
                  <div className="flex justify-between gap-3 text-xs font-semibold text-moss">
                    <dt>Repasse ao vendedor</dt>
                    <dd>{formatBRL(order.sellerNetCents)}</dd>
                  </div>
                </>
              ) : null}
            </dl>

            <div className="mt-5 space-y-2.5 border-t border-line pt-4">
              {canPay ? (
                <form action={payOrderAction}>
                  <input type="hidden" name="orderId" value={order.id} />
                  <SubmitButton
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-clay px-5 py-3 text-sm font-semibold text-white hover:bg-clay-dark disabled:opacity-60"
                    pendingText="Aprovando..."
                  >
                    {order.paymentMethod === "PIX" ? (
                      <QrCode className="size-4" />
                    ) : (
                      <CreditCard className="size-4" />
                    )}
                    Pagar {formatBRL(order.totalCents)}
                  </SubmitButton>
                  <p className="mt-1.5 text-center text-[10px] text-muted">
                    Pagamento sandbox · aprovação imediata · nenhum valor real
                  </p>
                </form>
              ) : null}

              {order.status === "PENDING_PAYMENT" && !isBuyer ? (
                <p className="rounded-xl bg-sand px-3 py-2.5 text-center text-xs text-muted">
                  Aguardando pagamento do comprador.
                </p>
              ) : null}

              {canShip ? <ShipOrderForm orderId={order.id} /> : null}

              {isSeller && order.status === "PAID" && order.fulfillment === "PICKUP" ? (
                <p className="inline-flex items-start gap-2 rounded-xl bg-sand px-3 py-2.5 text-xs text-muted">
                  <Handshake className="mt-0.5 size-4 shrink-0 text-moss" />
                  Valores em custódia. Combine a retirada e aguarde a confirmação do comprador.
                </p>
              ) : null}

              {canConfirmDelivery ? (
                <form action={confirmDeliveryAction}>
                  <input type="hidden" name="orderId" value={order.id} />
                  <SubmitButton
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-moss px-5 py-3 text-sm font-semibold text-white hover:bg-moss/90 disabled:opacity-60"
                    pendingText="Confirmando..."
                  >
                    <Package className="size-4" />
                    Confirmar recebimento
                  </SubmitButton>
                </form>
              ) : null}

              {canComplete ? (
                <form action={completeOrderAction}>
                  <input type="hidden" name="orderId" value={order.id} />
                  <SubmitButton
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-clay px-5 py-3 text-sm font-semibold text-white hover:bg-clay-dark disabled:opacity-60"
                    pendingText="Concluindo..."
                  >
                    <CheckCircle2 className="size-4" />
                    Concluir e liberar repasse
                  </SubmitButton>
                  <p className="mt-1.5 text-center text-[10px] text-muted">
                    Confirme só depois de receber e conferir o item.
                  </p>
                </form>
              ) : null}

              {canDispute ? (
                <div className="pt-1">
                  <DisputeForm orderId={order.id} />
                </div>
              ) : null}

              {canCancel ? (
                <div className="pt-1">
                  <CancelOrderForm
                    orderId={order.id}
                    description={
                      order.paymentMethod === "DIRECT"
                        ? "O item volta para a vitrine e o combinado é encerrado."
                        : "O estoque volta para o anúncio e o pagamento é estornado."
                    }
                  />
                </div>
              ) : null}

              {!canPay &&
              !canShip &&
              !canConfirmDelivery &&
              !canComplete &&
              !canCancel &&
              !canDispute &&
              order.status !== "PENDING_PAYMENT" ? (
                <p className="rounded-xl bg-sand px-3 py-2.5 text-center text-xs text-muted">
                  {order.status === "COMPLETED"
                    ? "Pedido concluído. Obrigado por garimpar!"
                    : order.status === "DISPUTED"
                      ? "Aguardando análise da disputa."
                      : ORDER_STATUS_LABEL[order.status]}
                </p>
              ) : null}
            </div>
          </div>
        </aside>
      </div>

      {order.status === "COMPLETED" ? (
        <section className="mt-8 grid gap-4 md:grid-cols-2">
          <div>
            <h2 className="mb-3 font-display text-xl font-semibold">Avaliações</h2>
            {otherReview ? (
              <div className="rounded-xl border border-line bg-paper p-4">
                <p className="text-sm font-semibold">
                  {otherReview.author.name} avaliou você
                </p>
                <p className="mt-1 text-sm text-gold">
                  {"★".repeat(otherReview.rating)}
                  <span className="text-line-strong">{"★".repeat(5 - otherReview.rating)}</span>
                </p>
                <p className="mt-2 text-sm text-muted">{otherReview.comment}</p>
              </div>
            ) : (
              <p className="text-sm text-muted">
                A outra parte ainda não avaliou este pedido.
              </p>
            )}
            {ownReview ? (
              <div className="mt-3 rounded-xl border border-line bg-sand/60 p-4">
                <p className="text-sm font-semibold">Sua avaliação</p>
                <p className="mt-1 text-sm text-gold">
                  {"★".repeat(ownReview.rating)}
                  <span className="text-line-strong">{"★".repeat(5 - ownReview.rating)}</span>
                </p>
                <p className="mt-2 text-sm text-muted">{ownReview.comment}</p>
              </div>
            ) : null}
          </div>
          {canReview ? (
            <ReviewForm orderId={order.id} targetName={counterpart.name} />
          ) : null}
        </section>
      ) : null}
    </div>
  );
}
