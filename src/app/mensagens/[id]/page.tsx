import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  ExternalLink,
  Lock,
  MessageCircle,
  ShieldCheck,
  ShieldQuestion,
} from "lucide-react";
import type { OrderStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatBRL, formatDateTime, timeAgo } from "@/lib/money";
import { ORDER_STATUS_LABEL, ORDER_STATUS_TONE } from "@/lib/orders";
import { ChatScroll } from "@/components/chat-scroll";
import { MessageForm } from "@/components/message-form";
import { Rating } from "@/components/rating";
import { ReportForm } from "@/components/report-form";
import { Avatar, Badge } from "@/components/ui";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Conversa" };
export const dynamic = "force-dynamic";

const CONTACT_UNLOCKED_STATUSES: OrderStatus[] = [
  "RESERVED",
  "PAID",
  "SHIPPED",
  "DELIVERED",
  "COMPLETED",
];

const LISTING_STATUS_LABEL: Record<string, string> = {
  ACTIVE: "Disponível",
  PAUSED: "Pausado",
  SOLD: "Vendido",
  REMOVED: "Removido",
  DRAFT: "Rascunho",
};

export default async function ConversationPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/mensagens/${id}`);

  const conversation = await db.conversation.findUnique({
    where: { id },
    include: {
      listing: {
        select: {
          id: true,
          title: true,
          priceCents: true,
          status: true,
          quantity: true,
          sellerId: true,
          images: { orderBy: { position: "asc" }, take: 1 },
        },
      },
      buyer: {
        select: { id: true, name: true, ratingAvg: true, ratingCount: true },
      },
      seller: {
        select: { id: true, name: true, ratingAvg: true, ratingCount: true },
      },
      messages: {
        orderBy: { createdAt: "asc" },
        include: { sender: { select: { id: true, name: true } } },
      },
    },
  });

  if (!conversation) notFound();
  const isBuyer = conversation.buyerId === user.id;
  const isSeller = conversation.sellerId === user.id;
  if (!isBuyer && !isSeller && user.role !== "ADMIN") notFound();

  const counterpart = isBuyer ? conversation.seller : conversation.buyer;
  const listing = conversation.listing;

  const order = await db.order.findFirst({
    where: { listingId: listing.id, buyerId: conversation.buyerId },
    orderBy: { createdAt: "desc" },
    select: { id: true, code: true, status: true, totalCents: true, createdAt: true },
  });

  const contactUnlocked = Boolean(
    order && CONTACT_UNLOCKED_STATUSES.includes(order.status),
  );
  const lastMessage = conversation.messages[conversation.messages.length - 1];

  return (
    <div className="container-page py-7 sm:py-9">
      <Link
        href="/painel?tab=mensagens"
        className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-clay"
      >
        <ArrowLeft className="size-3.5" /> Voltar às conversas
      </Link>

      <header className="mt-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <Avatar name={counterpart.name} size={46} />
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="font-display text-2xl font-semibold tracking-tight">
                {counterpart.name}
              </h1>
              <Rating
                value={counterpart.ratingAvg}
                count={counterpart.ratingCount}
                showEmpty
              />
            </div>
            <p className="text-xs text-muted">
              {isBuyer ? "Vendedor" : "Comprador"} · conversa sobre{" "}
              <Link
                href={`/anuncios/${listing.id}`}
                className="font-medium text-ink hover:text-clay"
              >
                {listing.title}
              </Link>
            </p>
          </div>
        </div>

        <Link
          href={`/vendedores/${counterpart.id}`}
          className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-paper px-4 py-2 text-xs font-semibold hover:border-clay hover:text-clay"
        >
          Ver perfil <ExternalLink className="size-3.5" />
        </Link>
      </header>

      <div className="mt-6 grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <section className="surface p-4 sm:p-5">
          {conversation.messages.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-line-strong bg-sand/40 px-6 py-12 text-center">
              <MessageCircle className="size-7 text-clay" />
              <p className="mt-2 font-display text-lg font-semibold">
                Comece a conversa
              </p>
              <p className="mt-1 max-w-xs text-sm text-muted">
                Pergunte sobre detalhes, medidas, estado de conservação ou
                combinação de entrega.
              </p>
            </div>
          ) : (
            <ChatScroll lastMessageId={lastMessage?.id ?? "empty"}>
              {conversation.messages.map((message) => {
                const mine = message.senderId === user.id;
                return (
                  <div
                    key={message.id}
                    className={cn(
                      "flex items-end gap-2",
                      mine ? "justify-end" : "justify-start",
                    )}
                  >
                    {!mine ? <Avatar name={message.sender.name} size={28} /> : null}
                    <div
                      className={cn(
                        "max-w-[85%] sm:max-w-[75%]",
                        mine ? "items-end text-right" : "items-start",
                      )}
                    >
                      <div
                        className={cn(
                          "inline-block rounded-2xl px-3.5 py-2 text-left text-sm leading-relaxed whitespace-pre-line",
                          mine
                            ? "rounded-br-md bg-clay text-white"
                            : "rounded-bl-md border border-line bg-paper text-ink",
                        )}
                      >
                        {message.body}
                      </div>
                      <div
                        className={cn(
                          "mt-1 flex flex-wrap items-center gap-1.5 text-[10px] text-muted",
                          mine ? "justify-end" : "justify-start",
                        )}
                      >
                        <span>{formatDateTime(message.createdAt)}</span>
                        {message.redacted ? (
                          <Badge className="bg-amber-100 text-amber-900 ring-amber-200">
                            contato oculto
                          </Badge>
                        ) : null}
                      </div>
                      {!mine ? (
                        <div className="mt-0.5">
                          <ReportForm
                            targetType="MESSAGE"
                            targetId={message.id}
                            label="Denunciar mensagem"
                          />
                        </div>
                      ) : null}
                    </div>
                  </div>
                );
              })}
            </ChatScroll>
          )}

          <div className="mt-4">
            <MessageForm conversationId={conversation.id} />
          </div>
        </section>

        <aside className="space-y-4">
          <div className="surface p-4">
            <div className="flex gap-3">
              <div className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-line bg-clay-soft/30">
                {listing.images[0] ? (
                  <Image
                    src={listing.images[0].url}
                    alt={listing.title}
                    fill
                    sizes="80px"
                    className="object-cover"
                  />
                ) : null}
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-wide text-muted">
                  Anúncio
                </p>
                <Link
                  href={`/anuncios/${listing.id}`}
                  className="line-clamp-2 text-sm font-semibold hover:text-clay"
                >
                  {listing.title}
                </Link>
                <p className="mt-0.5 font-display text-lg font-semibold text-clay">
                  {formatBRL(listing.priceCents)}
                </p>
                <p className="text-[11px] text-muted">
                  {LISTING_STATUS_LABEL[listing.status] ?? listing.status}
                  {listing.quantity > 0 ? ` · ${listing.quantity} em estoque` : ""}
                </p>
              </div>
            </div>

            <Link
              href={`/anuncios/${listing.id}`}
              className="mt-3 flex w-full items-center justify-center gap-1.5 rounded-full border border-line-strong bg-paper px-4 py-2 text-xs font-semibold hover:border-clay hover:text-clay"
            >
              Abrir anúncio <ArrowRight className="size-3.5" />
            </Link>
          </div>

          <div className="surface p-4">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              {contactUnlocked ? (
                <ShieldCheck className="size-4 text-moss" />
              ) : (
                <Lock className="size-4 text-amber-600" />
              )}
              {contactUnlocked ? "Contato liberado" : "Contato protegido"}
            </p>
            <p className="mt-1 text-[11px] leading-relaxed text-muted">
              {contactUnlocked
                ? "Já existe uma reserva/pagamento entre vocês. Ainda assim, prefira registrar o combinado no chat."
                : "Telefone, e-mail e links são ocultados até existir uma reserva ou pagamento. Isso protege os dois lados."}
            </p>

            {order ? (
              <div className="mt-3 rounded-xl border border-line bg-sand/60 p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[10px] font-semibold tracking-wide text-muted">
                    {order.code}
                  </span>
                  <span
                    className={cn(
                      "rounded-full px-2 py-0.5 text-[10px] font-semibold ring-1 ring-inset",
                      ORDER_STATUS_TONE[order.status],
                    )}
                  >
                    {ORDER_STATUS_LABEL[order.status]}
                  </span>
                </div>
                <p className="mt-1 text-xs font-medium">
                  {formatBRL(order.totalCents)}
                </p>
                <p className="text-[10px] text-muted">
                  {timeAgo(order.createdAt)}
                </p>
                <Link
                  href={`/pedidos/${order.id}`}
                  className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-clay hover:underline"
                >
                  Ver pedido <ArrowRight className="size-3.5" />
                </Link>
              </div>
            ) : (
              <p className="mt-3 flex items-start gap-1.5 rounded-xl bg-sand px-3 py-2 text-[11px] text-muted">
                <ShieldQuestion className="mt-0.5 size-3.5 shrink-0" />
                Ainda não há pedido. Feche pelo checkout para ganhar a proteção
                da plataforma.
              </p>
            )}
          </div>

          <div className="rounded-2xl border border-line bg-paper p-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted">
              Boas práticas
            </p>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-muted">
              <li>• Não envie códigos de verificação a ninguém.</li>
              <li>• Combine entrega e pagamento por aqui.</li>
              <li>• Confirme o recebimento só depois de conferir o item.</li>
            </ul>
            <div className="mt-2">
              <ReportForm
                targetType="USER"
                targetId={counterpart.id}
                label="Denunciar esta pessoa"
              />
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
