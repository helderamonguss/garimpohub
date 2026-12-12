import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Eye,
  Heart,
  MailCheck,
  MessageCircle,
  Package,
  PauseCircle,
  Pencil,
  PlayCircle,
  Plus,
  ShoppingBag,
  Sparkles,
  Trash2,
} from "lucide-react";
import type { ListingStatus, OfferStatus, OrderStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatBRL, formatDate, timeAgo, timeUntil } from "@/lib/money";
import { ACTIVE_ORDER_STATUSES } from "@/lib/orders";
import { OFFER_STATUS_LABEL, OFFER_STATUS_TONE } from "@/lib/offers";
import { setListingStatusAction } from "@/actions/listings";
import { ListingCard } from "@/components/listing-card";
import { OfferResponseForm } from "@/components/offer-response-form";
import { OrderStatusBadge } from "@/components/order-status-badge";
import { Rating } from "@/components/rating";
import { ResendVerification } from "@/components/resend-verification";
import { SubmitButton } from "@/components/submit-button";
import { Alert, Avatar, Badge, EmptyState } from "@/components/ui";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: "Painel" };
export const dynamic = "force-dynamic";

const TAB_IDS = ["anuncios", "pedidos", "favoritos", "ofertas", "mensagens"] as const;
type TabId = (typeof TAB_IDS)[number];

const TABS: { id: TabId; label: string; icon: typeof Package }[] = [
  { id: "anuncios", label: "Anúncios", icon: Package },
  { id: "pedidos", label: "Pedidos", icon: ShoppingBag },
  { id: "favoritos", label: "Favoritos", icon: Heart },
  { id: "ofertas", label: "Ofertas", icon: Sparkles },
  { id: "mensagens", label: "Mensagens", icon: MessageCircle },
];

const LISTING_STATUS_LABEL: Record<ListingStatus, string> = {
  DRAFT: "Rascunho",
  ACTIVE: "Ativo",
  PAUSED: "Pausado",
  SOLD: "Vendido",
  REMOVED: "Removido",
};

const LISTING_STATUS_TONE: Record<ListingStatus, string> = {
  DRAFT: "bg-stone-100 text-stone-600 ring-stone-200",
  ACTIVE: "bg-emerald-100 text-emerald-900 ring-emerald-200",
  PAUSED: "bg-amber-100 text-amber-900 ring-amber-200",
  SOLD: "bg-stone-200 text-stone-800 ring-stone-300",
  REMOVED: "bg-red-100 text-red-800 ring-red-200",
};

const SENT_OFFER_TONE: Record<OfferStatus, string> = OFFER_STATUS_TONE;

function asTab(value: string | undefined): TabId {
  return TAB_IDS.includes(value as TabId) ? (value as TabId) : "anuncios";
}

function statusActionLabel(status: ListingStatus) {
  if (status === "ACTIVE") return "Pausar";
  if (status === "PAUSED" || status === "REMOVED") return "Reativar";
  return "Anunciar";
}

export default async function DashboardPage({
  searchParams,
}: {
  searchParams: Promise<{
    tab?: string;
    ok?: string;
    erro?: string;
    bemvindo?: string;
    atualizado?: string;
  }>;
}) {
  const raw = await searchParams;
  const tab = asTab(raw.tab);
  const user = await requireUser(`/painel?tab=${tab}`);
  const now = new Date();

  const [
    activeListingsCount,
    purchasesInProgress,
    salesInProgress,
    favoritesCount,
    receivedOffersCount,
    conversationsCount,
    listings,
    orders,
    favorites,
    receivedOffers,
    sentOffers,
    conversations,
  ] = await Promise.all([
    db.listing.count({ where: { sellerId: user.id, status: "ACTIVE" } }),
    db.order.count({
      where: {
        buyerId: user.id,
        status: { in: ACTIVE_ORDER_STATUSES },
      },
    }),
    db.order.count({
      where: {
        sellerId: user.id,
        status: { in: ACTIVE_ORDER_STATUSES },
      },
    }),
    db.favorite.count({ where: { userId: user.id } }),
    db.offer.count({
      where: {
        sellerId: user.id,
        status: "PENDING",
        createdById: { not: user.id },
        expiresAt: { gt: now },
      },
    }),
    db.conversation.count({
      where: { OR: [{ buyerId: user.id }, { sellerId: user.id }] },
    }),
    db.listing.findMany({
      where: { sellerId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        images: { orderBy: { position: "asc" }, take: 1 },
        category: true,
        _count: { select: { favorites: true, orders: true } },
      },
    }),
    db.order.findMany({
      where: { OR: [{ buyerId: user.id }, { sellerId: user.id }] },
      orderBy: { createdAt: "desc" },
      take: 50,
      include: {
        buyer: { select: { id: true, name: true } },
        seller: { select: { id: true, name: true } },
        listing: { select: { id: true, images: { take: 1 } } },
      },
    }),
    db.favorite.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        listing: {
          include: {
            images: { orderBy: { position: "asc" }, take: 1 },
            seller: {
              select: { id: true, name: true, ratingAvg: true, ratingCount: true },
            },
          },
        },
      },
    }),
    db.offer.findMany({
      where: {
        sellerId: user.id,
        status: "PENDING",
        createdById: { not: user.id },
        expiresAt: { gt: now },
      },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        buyer: { select: { id: true, name: true, ratingAvg: true, ratingCount: true } },
        listing: { select: { id: true, title: true, priceCents: true } },
      },
    }),
    db.offer.findMany({
      where: { buyerId: user.id },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: {
        seller: { select: { id: true, name: true } },
        listing: {
          select: {
            id: true,
            title: true,
            priceCents: true,
            status: true,
            images: { take: 1 },
          },
        },
      },
    }),
    db.conversation.findMany({
      where: { OR: [{ buyerId: user.id }, { sellerId: user.id }] },
      orderBy: { lastMessageAt: "desc" },
      take: 30,
      include: {
        buyer: { select: { id: true, name: true } },
        seller: { select: { id: true, name: true } },
        listing: {
          select: { id: true, title: true, status: true, images: { take: 1 } },
        },
        messages: {
          orderBy: { createdAt: "desc" },
          take: 1,
          select: { body: true, createdAt: true, senderId: true, redacted: true },
        },
      },
    }),
  ]);

  const purchases = orders.filter((order) => order.buyerId === user.id);
  const sales = orders.filter((order) => order.sellerId === user.id);
  const activeOffers = receivedOffers.length;
  const pendingSent = sentOffers.filter(
    (offer) => offer.status === "ACCEPTED" && offer.expiresAt.getTime() > now.getTime(),
  );

  const counts: Record<TabId, number | null> = {
    anuncios: listings.length,
    pedidos: purchasesInProgress + salesInProgress,
    favoritos: favoritesCount,
    ofertas: receivedOffersCount,
    mensagens: conversationsCount,
  };

  return (
    <div className="container-page py-8 sm:py-10">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-center gap-3">
          <Avatar name={user.name} size={52} />
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay">
              Seu painel
            </p>
            <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
              Olá, {user.name.split(" ")[0]}
            </h1>
            <p className="mt-0.5 text-xs text-muted">
              Membro desde {formatDate(new Date())} · {user.city ?? "Brasil"}
              {user.state ? `, ${user.state}` : ""}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            href={`/vendedores/${user.id}`}
            className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-paper px-4 py-2 text-xs font-semibold hover:border-clay hover:text-clay"
          >
            <BadgeCheck className="size-4" />
            Ver perfil público
          </Link>
          <Link
            href="/anunciar"
            className="inline-flex items-center gap-1.5 rounded-full bg-clay px-4 py-2 text-xs font-semibold text-white hover:bg-clay-dark"
          >
            <Plus className="size-4" />
            Anunciar
          </Link>
        </div>
      </div>

      <div className="mt-5 space-y-2">
        {raw.bemvindo ? (
          <Alert tone="success">
            Conta criada! Confirme seu e-mail para ganhar o selo de verificação.
          </Alert>
        ) : null}
        {raw.atualizado ? <Alert tone="success">Alterações salvas.</Alert> : null}
        {raw.ok ? <Alert tone="success">{raw.ok}</Alert> : null}
        {raw.erro ? <Alert tone="error">{raw.erro}</Alert> : null}
        {!user.emailVerifiedAt ? (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="flex items-start gap-3">
                <span className="grid size-9 shrink-0 place-items-center rounded-full bg-amber-100 text-amber-800">
                  <MailCheck className="size-4" />
                </span>
                <div>
                  <p className="text-sm font-semibold text-amber-900">
                    Confirme seu e-mail
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-amber-800/80">
                    A verificação deixa seu perfil mais confiável e libera o selo
                    nos anúncios. O link é exibido no console em desenvolvimento.
                  </p>
                </div>
              </div>
              <ResendVerification />
            </div>
          </div>
        ) : null}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
        <StatCard label="Anúncios ativos" value={activeListingsCount} href="/painel?tab=anuncios" />
        <StatCard label="Compras em andamento" value={purchasesInProgress} href="/painel?tab=pedidos" />
        <StatCard label="Vendas em andamento" value={salesInProgress} href="/painel?tab=pedidos" />
        <StatCard label="Ofertas aguardando" value={receivedOffersCount + pendingSent.length} href="/painel?tab=ofertas" />
      </div>

      <nav
        aria-label="Seções do painel"
        className="mt-7 flex gap-1.5 overflow-x-auto border-b border-line pb-px"
      >
        {TABS.map((item) => {
          const Icon = item.icon;
          const active = tab === item.id;
          const count = counts[item.id];
          return (
            <Link
              key={item.id}
              href={`/painel?tab=${item.id}`}
              aria-current={active ? "page" : undefined}
              className={cn(
                "inline-flex shrink-0 items-center gap-1.5 rounded-t-xl border-b-2 px-3.5 py-2.5 text-sm font-medium transition",
                active
                  ? "border-clay text-clay"
                  : "border-transparent text-muted hover:text-ink",
              )}
            >
              <Icon className="size-4" />
              {item.label}
              {count ? (
                <span
                  className={cn(
                    "rounded-full px-1.5 py-0.5 text-[10px] font-bold",
                    active ? "bg-clay text-white" : "bg-sand text-muted",
                  )}
                >
                  {count}
                </span>
              ) : null}
            </Link>
          );
        })}
      </nav>

      <div className="mt-6">
        {tab === "anuncios" ? (
          <section>
            <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="font-display text-xl font-semibold">Meus anúncios</h2>
                <p className="text-xs text-muted">
                  {listings.length} no total · {activeListingsCount} ativo(s)
                </p>
              </div>
              <Link
                href="/anunciar"
                className="inline-flex items-center gap-1.5 rounded-full bg-clay px-4 py-2 text-xs font-semibold text-white hover:bg-clay-dark"
              >
                <Plus className="size-4" /> Novo anúncio
              </Link>
            </div>

            {listings.length === 0 ? (
              <EmptyState
                title="Sua vitrine está vazia"
                description="Publique seu primeiro achado: fotos honestas e uma boa descrição vendem mais rápido."
                action={
                  <Link
                    href="/anunciar"
                    className="rounded-full bg-clay px-5 py-2.5 text-sm font-semibold text-white hover:bg-clay-dark"
                  >
                    Anunciar agora
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-2.5">
                {listings.map((listing) => (
                  <li
                    key={listing.id}
                    className="flex flex-col gap-3 rounded-2xl border border-line bg-paper p-3 sm:flex-row sm:items-center"
                  >
                    <div className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-line bg-clay-soft/30">
                      {listing.images[0] ? (
                        <Image
                          src={listing.images[0].url}
                          alt={listing.title}
                          fill
                          sizes="80px"
                          className="object-cover"
                        />
                      ) : (
                        <span className="grid h-full place-items-center text-[10px] text-muted">
                          Sem foto
                        </span>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <Badge className={LISTING_STATUS_TONE[listing.status]}>
                          {LISTING_STATUS_LABEL[listing.status]}
                        </Badge>
                        <span className="text-[11px] text-muted">
                          {listing.category.emoji} {listing.category.name}
                        </span>
                      </div>
                      <Link
                        href={`/anuncios/${listing.id}`}
                        className="mt-1 line-clamp-1 font-medium hover:text-clay"
                      >
                        {listing.title}
                      </Link>
                      <p className="mt-0.5 text-xs text-muted">
                        {formatBRL(listing.priceCents)} · estoque {listing.quantity} ·{" "}
                        {listing._count.favorites} favorito(s) · {listing.views} visita(s)
                      </p>
                    </div>

                    <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                      <Link
                        href={`/anuncios/${listing.id}/editar`}
                        className="inline-flex items-center gap-1 rounded-full border border-line-strong bg-paper px-3 py-1.5 text-xs font-semibold hover:border-clay hover:text-clay"
                      >
                        <Pencil className="size-3.5" /> Editar
                      </Link>

                      {listing.status !== "ACTIVE" ? (
                        <form action={setListingStatusAction}>
                          <input type="hidden" name="listingId" value={listing.id} />
                          <input type="hidden" name="action" value="activate" />
                          <SubmitButton
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-semibold text-emerald-800 hover:bg-emerald-100 disabled:opacity-60"
                            pendingText="..."
                          >
                            <PlayCircle className="size-3.5" /> {statusActionLabel(listing.status)}
                          </SubmitButton>
                        </form>
                      ) : (
                        <form action={setListingStatusAction}>
                          <input type="hidden" name="listingId" value={listing.id} />
                          <input type="hidden" name="action" value="pause" />
                          <SubmitButton
                            className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 disabled:opacity-60"
                            pendingText="..."
                          >
                            <PauseCircle className="size-3.5" /> Pausar
                          </SubmitButton>
                        </form>
                      )}

                      {listing.status !== "REMOVED" ? (
                        <form action={setListingStatusAction}>
                          <input type="hidden" name="listingId" value={listing.id} />
                          <input type="hidden" name="action" value="remove" />
                          <SubmitButton
                            className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-3 py-1.5 text-xs font-semibold text-red-700 hover:bg-red-100 disabled:opacity-60"
                            pendingText="..."
                          >
                            <Trash2 className="size-3.5" /> Remover
                          </SubmitButton>
                        </form>
                      ) : null}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {tab === "pedidos" ? (
          <section className="grid gap-6 lg:grid-cols-2">
            <OrderColumn
              title="Compras"
              description="Pedidos que você fez como comprador."
              orders={purchases}
              side="buyer"
              empty="Você ainda não comprou nada. Explore a vitrine para achar algo bom."
            />
            <OrderColumn
              title="Vendas"
              description="Pedidos recebidos nos seus anúncios."
              orders={sales}
              side="seller"
              empty="Nenhuma venda ainda. Compartilhe seus anúncios para acelerar."
            />
          </section>
        ) : null}

        {tab === "favoritos" ? (
          <section>
            <div className="mb-4">
              <h2 className="font-display text-xl font-semibold">Favoritos</h2>
              <p className="text-xs text-muted">
                {favoritesCount} item(ns) salvos para depois.
              </p>
            </div>
            {favorites.length === 0 ? (
              <EmptyState
                title="Nenhum favorito ainda"
                description="Toque no coração dos anúncios que te interessam para guardá-los aqui."
                action={
                  <Link
                    href="/"
                    className="rounded-full bg-clay px-5 py-2.5 text-sm font-semibold text-white hover:bg-clay-dark"
                  >
                    Garimpar agora
                  </Link>
                }
              />
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
                {favorites.map((favorite) => (
                  <ListingCard
                    key={favorite.listingId}
                    listing={favorite.listing}
                    favorited
                    returnTo="/painel?tab=favoritos"
                  />
                ))}
              </div>
            )}
          </section>
        ) : null}

        {tab === "ofertas" ? (
          <section className="space-y-8">
            <div>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <h2 className="font-display text-xl font-semibold">
                    Ofertas recebidas
                  </h2>
                  <p className="text-xs text-muted">
                    {activeOffers === 0
                      ? "Nenhuma proposta aguardando resposta."
                      : `${activeOffers} proposta(s) aguardando sua resposta.`}
                  </p>
                </div>
              </div>

              {receivedOffers.length === 0 ? (
                <EmptyState
                  title="Sem ofertas no momento"
                  description="Quando alguém propuser um valor nos seus anúncios, a resposta aparece aqui."
                />
              ) : (
                <ul className="space-y-3">
                  {receivedOffers.map((offer) => (
                    <li
                      key={offer.id}
                      className="rounded-2xl border border-gold/40 bg-amber-50/50 p-4"
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <Avatar name={offer.buyer.name} size={32} />
                          <div>
                            <Link
                              href={`/vendedores/${offer.buyer.id}`}
                              className="text-sm font-semibold hover:text-clay"
                            >
                              {offer.buyer.name}
                            </Link>
                            <Rating
                              value={offer.buyer.ratingAvg}
                              count={offer.buyer.ratingCount}
                              showEmpty
                              className="ml-1.5"
                            />
                          </div>
                        </div>
                        <p className="font-display text-xl font-semibold">
                          {formatBRL(offer.amountCents)}
                        </p>
                      </div>

                      <p className="mt-2 text-xs text-muted">
                        no anúncio{" "}
                        <Link
                          href={`/anuncios/${offer.listing.id}`}
                          className="font-medium text-ink hover:text-clay"
                        >
                          {offer.listing.title}
                        </Link>{" "}
                        (pedido: {formatBRL(offer.listing.priceCents)})
                      </p>
                      {offer.message ? (
                        <p className="mt-1 text-xs text-muted">“{offer.message}”</p>
                      ) : null}
                      <p className="mt-1 text-[10px] text-muted">
                        expira {timeUntil(offer.expiresAt)}
                      </p>

                      <div className="mt-3">
                        <OfferResponseForm
                          offerId={offer.id}
                          amountCents={offer.amountCents}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <div>
              <h2 className="font-display text-xl font-semibold">Ofertas enviadas</h2>
              <p className="mb-4 text-xs text-muted">
                Acompanhe as propostas que você fez como comprador.
              </p>

              {sentOffers.length === 0 ? (
                <EmptyState
                  title="Nenhuma oferta enviada"
                  description="Abra um anúncio e use “Negociar” para propor um valor ao vendedor."
                />
              ) : (
                <ul className="space-y-2">
                  {sentOffers.map((offer) => {
                    const usable =
                      offer.status === "ACCEPTED" &&
                      offer.listing.status === "ACTIVE" &&
                      offer.expiresAt.getTime() > now.getTime();
                    return (
                      <li
                        key={offer.id}
                        className="flex flex-wrap items-center gap-3 rounded-xl border border-line bg-paper p-3"
                      >
                        <div className="relative size-12 shrink-0 overflow-hidden rounded-lg border border-line bg-clay-soft/30">
                          {offer.listing.images[0] ? (
                            <Image
                              src={offer.listing.images[0].url}
                              alt={offer.listing.title}
                              fill
                              sizes="48px"
                              className="object-cover"
                            />
                          ) : null}
                        </div>
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/anuncios/${offer.listing.id}`}
                            className="line-clamp-1 text-sm font-medium hover:text-clay"
                          >
                            {offer.listing.title}
                          </Link>
                          <p className="text-[11px] text-muted">
                            {formatBRL(offer.amountCents)} · vendedor{" "}
                            {offer.seller.name} · {timeAgo(offer.createdAt)}
                          </p>
                        </div>
                        <span
                          className={cn(
                            "rounded-full px-2.5 py-1 text-[10px] font-semibold",
                            SENT_OFFER_TONE[offer.status],
                          )}
                        >
                          {OFFER_STATUS_LABEL[offer.status]}
                        </span>
                        {usable ? (
                          <Link
                            href={`/checkout/${offer.listing.id}?oferta=${offer.id}`}
                            className="inline-flex items-center gap-1 rounded-full bg-clay px-3 py-1.5 text-xs font-semibold text-white hover:bg-clay-dark"
                          >
                            Finalizar compra <ArrowRight className="size-3.5" />
                          </Link>
                        ) : null}
                      </li>
                    );
                  })}
                </ul>
              )}
            </div>
          </section>
        ) : null}

        {tab === "mensagens" ? (
          <section>
            <div className="mb-4">
              <h2 className="font-display text-xl font-semibold">Mensagens</h2>
              <p className="text-xs text-muted">
                Contatos externos ficam ocultos até o pedido ser reservado ou pago.
              </p>
            </div>

            {conversations.length === 0 ? (
              <EmptyState
                title="Nenhuma conversa ainda"
                description="Tire dúvidas com o vendedor pelo chat — tudo registrado na plataforma."
                action={
                  <Link
                    href="/"
                    className="rounded-full bg-clay px-5 py-2.5 text-sm font-semibold text-white hover:bg-clay-dark"
                  >
                    Ver anúncios
                  </Link>
                }
              />
            ) : (
              <ul className="space-y-2">
                {conversations.map((conversation) => {
                  const counterpart =
                    conversation.buyerId === user.id
                      ? conversation.seller
                      : conversation.buyer;
                  const lastMessage = conversation.messages[0];
                  return (
                    <li key={conversation.id}>
                      <Link
                        href={`/mensagens/${conversation.id}`}
                        className="flex items-center gap-3 rounded-2xl border border-line bg-paper p-3 transition hover:border-line-strong hover:shadow-lift"
                      >
                        <div className="relative size-14 shrink-0 overflow-hidden rounded-xl border border-line bg-clay-soft/30">
                          {conversation.listing.images[0] ? (
                            <Image
                              src={conversation.listing.images[0].url}
                              alt={conversation.listing.title}
                              fill
                              sizes="56px"
                              className="object-cover"
                            />
                          ) : null}
                        </div>

                        <div className="min-w-0 flex-1">
                          <div className="flex items-center justify-between gap-2">
                            <p className="truncate text-sm font-semibold">
                              {counterpart.name}
                            </p>
                            <span className="shrink-0 text-[10px] text-muted">
                              {lastMessage ? timeAgo(lastMessage.createdAt) : timeAgo(conversation.lastMessageAt)}
                            </span>
                          </div>
                          <p className="truncate text-[11px] text-muted">
                            {conversation.listing.title}
                          </p>
                          <p className="mt-0.5 line-clamp-1 text-xs text-muted">
                            {lastMessage
                              ? `${lastMessage.senderId === user.id ? "Você: " : ""}${lastMessage.body}`
                              : "Conversa iniciada. Diga olá!"}
                          </p>
                        </div>

                        {conversation.listing.status === "SOLD" ? (
                          <span className="shrink-0 rounded-full bg-stone-200 px-2 py-1 text-[10px] font-semibold text-stone-700">
                            Vendido
                          </span>
                        ) : null}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        ) : null}
      </div>
    </div>
  );
}

function StatCard({
  label,
  value,
  href,
}: {
  label: string;
  value: number;
  href: string;
}) {
  return (
    <Link
      href={href}
      className="rounded-2xl border border-line bg-paper px-4 py-3 transition hover:border-clay/40 hover:shadow-lift"
    >
      <p className="font-display text-2xl font-semibold">{value}</p>
      <p className="mt-0.5 text-[11px] leading-tight text-muted">{label}</p>
    </Link>
  );
}

function OrderColumn({
  title,
  description,
  orders,
  side,
  empty,
}: {
  title: string;
  description: string;
  orders: Array<{
    id: string;
    code: string;
    listingTitle: string;
    totalCents: number;
    status: OrderStatus;
    createdAt: Date;
    buyerId: string;
    sellerId: string;
    buyer: { id: string; name: string };
    seller: { id: string; name: string };
    listing: { id: string; images: { url: string }[] };
  }>;
  side: "buyer" | "seller";
  empty: string;
}) {
  return (
    <div>
      <div className="mb-3">
        <h2 className="font-display text-xl font-semibold">{title}</h2>
        <p className="text-xs text-muted">{description}</p>
      </div>

      {orders.length === 0 ? (
        <EmptyState title="Nada por aqui" description={empty} />
      ) : (
        <ul className="space-y-2">
          {orders.map((order) => {
            const counterpart = side === "buyer" ? order.seller : order.buyer;
            return (
              <li key={order.id}>
                <Link
                  href={`/pedidos/${order.id}`}
                  className="flex items-center gap-3 rounded-xl border border-line bg-paper p-3 transition hover:border-line-strong hover:shadow-lift"
                >
                  <div className="relative size-12 shrink-0 overflow-hidden rounded-lg border border-line bg-clay-soft/30">
                    {order.listing.images[0] ? (
                      <Image
                        src={order.listing.images[0].url}
                        alt={order.listingTitle}
                        fill
                        sizes="48px"
                        className="object-cover"
                      />
                    ) : null}
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="text-[10px] font-semibold tracking-wide text-muted">
                        {order.code}
                      </span>
                      <OrderStatusBadge status={order.status} />
                    </div>
                    <p className="mt-0.5 line-clamp-1 text-sm font-medium">
                      {order.listingTitle}
                    </p>
                    <p className="text-[11px] text-muted">
                      {side === "buyer" ? "Vendedor" : "Comprador"}: {counterpart.name} ·{" "}
                      {formatBRL(order.totalCents)} · {timeAgo(order.createdAt)}
                    </p>
                  </div>
                  <Eye className="size-4 shrink-0 text-muted" />
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
