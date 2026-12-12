import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowRight,
  CalendarDays,
  Eye,
  Heart,
  MapPin,
  MessageCircle,
  PackageCheck,
  Pencil,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { formatBRL, formatDate, timeAgo, timeUntil } from "@/lib/money";
import { CONDITION_LABEL } from "@/lib/orders";
import { OFFER_STATUS_LABEL, OFFER_STATUS_TONE } from "@/lib/offers";
import { stateName } from "@/lib/utils";
import { toggleFavoriteAction, toggleFollowAction } from "@/actions/listings";
import { startConversationAction } from "@/actions/messages";
import { ListingCard } from "@/components/listing-card";
import { MakeOfferForm } from "@/components/make-offer-form";
import { OfferResponseForm } from "@/components/offer-response-form";
import { ReportForm } from "@/components/report-form";
import { Rating } from "@/components/rating";
import { SubmitButton } from "@/components/submit-button";
import { Avatar, Badge, EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

type Params = Promise<{ id: string }>;

export async function generateMetadata({
  params,
}: {
  params: Params;
}): Promise<Metadata> {
  const { id } = await params;
  const listing = await db.listing.findUnique({
    where: { id },
    select: { title: true, description: true, images: { take: 1 } },
  });
  if (!listing) return { title: "Anúncio não encontrado" };

  return {
    title: listing.title,
    description: listing.description.slice(0, 160),
    openGraph: listing.images[0]
      ? { images: [{ url: listing.images[0].url }] }
      : undefined,
  };
}

export default async function ListingPage({ params }: { params: Params }) {
  const { id } = await params;
  const user = await getSessionUser();

  const listing = await db.listing.findUnique({
    where: { id },
    include: {
      images: { orderBy: { position: "asc" } },
      category: true,
      seller: {
        select: {
          id: true,
          name: true,
          bio: true,
          city: true,
          state: true,
          createdAt: true,
          ratingAvg: true,
          ratingCount: true,
          emailVerifiedAt: true,
          _count: { select: { followers: true } },
        },
      },
    },
  });

  if (!listing) notFound();

  const isOwner = user?.id === listing.sellerId;
  const canView = listing.status !== "REMOVED" && listing.status !== "DRAFT";
  if (!canView && !isOwner && user?.role !== "ADMIN") notFound();

  // Contagem de visitas sem bloquear a renderização em caso de falha.
  db.listing
    .update({ where: { id: listing.id }, data: { views: { increment: 1 } } })
    .catch(() => undefined);

  const available = listing.status === "ACTIVE" && listing.quantity > 0;

  const [favorited, following, conversation, acceptedOffer, sentOffers, receivedOffers, completedSales, similar] =
    await Promise.all([
      user
        ? db.favorite.findUnique({
            where: { userId_listingId: { userId: user.id, listingId: listing.id } },
            select: { userId: true },
          })
        : null,
      user && !isOwner
        ? db.follow.findUnique({
            where: {
              followerId_followingId: {
                followerId: user.id,
                followingId: listing.sellerId,
              },
            },
            select: { followerId: true },
          })
        : null,
      user && !isOwner
        ? db.conversation.findUnique({
            where: {
              listingId_buyerId: { listingId: listing.id, buyerId: user.id },
            },
            select: { id: true },
          })
        : null,
      user && !isOwner
        ? db.offer.findFirst({
            where: {
              listingId: listing.id,
              buyerId: user.id,
              status: "ACCEPTED",
              expiresAt: { gt: new Date() },
            },
            orderBy: { createdAt: "desc" },
            select: { id: true, amountCents: true },
          })
        : null,
      user && !isOwner
        ? db.offer.findMany({
            where: { listingId: listing.id, buyerId: user.id },
            orderBy: { createdAt: "desc" },
            take: 5,
            select: {
              id: true,
              amountCents: true,
              status: true,
              expiresAt: true,
            },
          })
        : [],
      isOwner
        ? db.offer.findMany({
            where: {
              listingId: listing.id,
              status: "PENDING",
              createdById: { not: listing.sellerId },
              expiresAt: { gt: new Date() },
            },
            orderBy: { createdAt: "desc" },
            include: {
              buyer: { select: { id: true, name: true, ratingAvg: true, ratingCount: true } },
            },
          })
        : [],
      db.order.count({
        where: { sellerId: listing.sellerId, status: "COMPLETED" },
      }),
      db.listing.findMany({
        where: {
          status: "ACTIVE",
          categoryId: listing.categoryId,
          id: { not: listing.id },
        },
        orderBy: { createdAt: "desc" },
        take: 4,
        include: {
          images: { orderBy: { position: "asc" }, take: 1 },
          seller: {
            select: { id: true, name: true, ratingAvg: true, ratingCount: true },
          },
        },
      }),
    ]);

  return (
    <div className="container-page py-7 sm:py-10">
      <nav className="mb-5 flex flex-wrap items-center gap-1.5 text-xs text-muted">
        <Link href="/" className="hover:text-clay">Início</Link>
        <span>/</span>
        <Link href={`/?category=${listing.category.slug}`} className="hover:text-clay">
          {listing.category.emoji} {listing.category.name}
        </Link>
        <span>/</span>
        <span className="max-w-[16rem] truncate text-ink">{listing.title}</span>
      </nav>

      <div className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_370px]">
        <div className="min-w-0">
          <div className="grid gap-2 sm:grid-cols-[1fr_92px]">
            <div className="relative aspect-[4/3] overflow-hidden rounded-2xl border border-line bg-paper">
              {listing.images[0] ? (
                <Image
                  src={listing.images[0].url}
                  alt={listing.images[0].alt ?? listing.title}
                  fill
                  priority
                  sizes="(max-width: 1024px) 100vw, 720px"
                  className="object-cover"
                />
              ) : (
                <span className="grid h-full place-items-center text-sm text-muted">
                  Sem foto
                </span>
              )}
            </div>

            {listing.images.length > 1 ? (
              <div className="grid grid-cols-4 gap-2 sm:grid-cols-1">
                {listing.images.slice(1, 4).map((image) => (
                  <div
                    key={image.id}
                    className="relative aspect-square overflow-hidden rounded-xl border border-line bg-paper"
                  >
                    <Image
                      src={image.url}
                      alt={image.alt ?? listing.title}
                      fill
                      sizes="92px"
                      className="object-cover"
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </div>

          <div className="mt-6">
            <div className="flex flex-wrap items-center gap-2">
              <Badge className="bg-clay-soft text-clay-dark ring-clay/10">
                {CONDITION_LABEL[listing.condition]}
              </Badge>
              <span className="inline-flex items-center gap-1 text-xs text-muted">
                <MapPin className="size-3.5" />
                {listing.city} — {stateName(listing.state)}
              </span>
              <span className="inline-flex items-center gap-1 text-xs text-muted">
                <Eye className="size-3.5" />
                {listing.views + 1} visitas
              </span>
              <span className="text-xs text-muted">publicado {timeAgo(listing.createdAt)}</span>
              {listing.status !== "ACTIVE" ? (
                <Badge className="bg-stone-200 text-stone-700 ring-stone-300">
                  {listing.status === "SOLD"
                    ? "Vendido"
                    : listing.status === "PAUSED"
                      ? "Pausado"
                      : listing.status}
                </Badge>
              ) : null}
            </div>

            <h1 className="mt-3 font-display text-3xl leading-tight font-semibold tracking-tight sm:text-4xl">
              {listing.title}
            </h1>
            <p className="mt-2 font-display text-3xl font-semibold text-clay sm:hidden">
              {formatBRL(listing.priceCents)}
            </p>
          </div>

          <div className="mt-7 grid gap-6 sm:grid-cols-[minmax(0,1fr)_260px]">
            <div>
              <h2 className="font-display text-xl font-semibold">Sobre o item</h2>
              <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-muted">
                {listing.description}
              </p>

              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-xl border border-line bg-paper px-3.5 py-3">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                    Quantidade
                  </dt>
                  <dd className="mt-0.5 font-medium">
                    {listing.quantity > 0 ? `${listing.quantity} disponível(is)` : "Esgotado"}
                  </dd>
                </div>
                <div className="rounded-xl border border-line bg-paper px-3.5 py-3">
                  <dt className="text-[11px] font-semibold uppercase tracking-wide text-muted">
                    Entrega
                  </dt>
                  <dd className="mt-0.5 font-medium">
                    {[listing.acceptsShipping ? "envio" : null, listing.acceptsPickup ? "retirada" : null]
                      .filter(Boolean)
                      .join(" · ") || "a combinar"}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="rounded-2xl border border-line bg-paper p-4">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-muted">
                Vendedor
              </p>
              <div className="mt-3 flex items-center gap-3">
                <Avatar name={listing.seller.name} size={44} />
                <div className="min-w-0">
                  <Link
                    href={`/vendedores/${listing.seller.id}`}
                    className="block truncate text-sm font-semibold hover:text-clay"
                  >
                    {listing.seller.name}
                  </Link>
                  <Rating
                    value={listing.seller.ratingAvg}
                    count={listing.seller.ratingCount}
                    showEmpty
                  />
                </div>
              </div>
              <ul className="mt-3 space-y-1.5 text-xs text-muted">
                <li className="flex items-center gap-1.5">
                  <MapPin className="size-3.5" />
                  {listing.seller.city ?? "—"}
                  {listing.seller.state ? `, ${listing.seller.state}` : ""}
                </li>
                <li className="flex items-center gap-1.5">
                  <CalendarDays className="size-3.5" />
                  na plataforma desde {formatDate(listing.seller.createdAt)}
                </li>
                <li className="flex items-center gap-1.5">
                  <PackageCheck className="size-3.5" />
                  {completedSales} vendas concluídas
                </li>
                <li className="flex items-center gap-1.5">
                  <Heart className="size-3.5" />
                  {listing.seller._count.followers} seguidores
                </li>
              </ul>

              <Link
                href={`/vendedores/${listing.seller.id}`}
                className="mt-3 inline-flex text-xs font-semibold text-clay hover:underline"
              >
                Ver perfil e avaliações <ArrowRight className="ml-1 size-3.5" />
              </Link>

              {user && !isOwner ? (
                <form action={toggleFollowAction} className="mt-3">
                  <input type="hidden" name="followingId" value={listing.sellerId} />
                  <SubmitButton
                    className={`w-full rounded-full border px-4 py-2 text-xs font-semibold transition ${
                      following
                        ? "border-moss bg-moss-soft text-moss"
                        : "border-line-strong bg-paper hover:border-clay hover:text-clay"
                    }`}
                    pendingText="..."
                  >
                    {following ? "Seguindo vendedor" : "Seguir vendedor"}
                  </SubmitButton>
                </form>
              ) : null}
            </div>
          </div>

          {isOwner && receivedOffers.length > 0 ? (
            <section className="mt-8 rounded-2xl border border-gold/40 bg-amber-50/60 p-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-bold uppercase tracking-[0.12em] text-amber-800">
                    Ofertas recebidas
                  </p>
                  <h2 className="font-display text-xl font-semibold">
                    {receivedOffers.length} proposta(s) aguardando
                  </h2>
                </div>
                <Link href="/painel?tab=offers" className="text-xs font-semibold text-clay hover:underline">
                  Ver todas
                </Link>
              </div>
              <div className="mt-4 space-y-3">
                {receivedOffers.map((offer) => (
                  <div key={offer.id} className="rounded-xl border border-line bg-paper p-3.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Avatar name={offer.buyer.name} size={28} />
                        <div>
                          <Link
                            href={`/vendedores/${offer.buyer.id}`}
                            className="text-sm font-medium hover:text-clay"
                          >
                            {offer.buyer.name}
                          </Link>
                          <Rating
                            value={offer.buyer.ratingAvg}
                            count={offer.buyer.ratingCount}
                            showEmpty
                            className="ml-2"
                          />
                        </div>
                      </div>
                      <p className="font-display text-lg font-semibold">
                        {formatBRL(offer.amountCents)}
                      </p>
                    </div>
                    {offer.message ? (
                      <p className="mt-1.5 text-xs text-muted">“{offer.message}”</p>
                    ) : null}
                    <p className="mt-1 text-[10px] text-muted">
                      expira {timeUntil(offer.expiresAt)}
                    </p>
                    <div className="mt-2.5">
                      <OfferResponseForm offerId={offer.id} amountCents={offer.amountCents} />
                    </div>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          {user && !isOwner && sentOffers.length > 0 ? (
            <section className="mt-8">
              <h2 className="font-display text-xl font-semibold">Suas ofertas</h2>
              <div className="mt-3 space-y-2">
                {sentOffers.map((offer) => (
                  <div
                    key={offer.id}
                    className="flex items-center justify-between gap-3 rounded-xl border border-line bg-paper px-3.5 py-2.5 text-sm"
                  >
                    <span className="font-medium">{formatBRL(offer.amountCents)}</span>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${OFFER_STATUS_TONE[offer.status]}`}
                    >
                      {OFFER_STATUS_LABEL[offer.status]}
                    </span>
                  </div>
                ))}
              </div>
            </section>
          ) : null}

          <section className="mt-8 rounded-2xl border border-line bg-paper p-5">
            <h2 className="inline-flex items-center gap-2 font-display text-lg font-semibold">
              <ShieldCheck className="size-5 text-moss" />
              Dicas de segurança
            </h2>
            <ul className="mt-2 grid gap-2 text-xs leading-relaxed text-muted sm:grid-cols-2">
              <li>• Converse e pague dentro do GarimpoHub.</li>
              <li>• Nunca envie códigos de verificação a ninguém.</li>
              <li>• Confirme o recebimento só depois de conferir o item.</li>
              <li>• Desconfie de pressa e de preço muito abaixo do mercado.</li>
            </ul>
            <div className="mt-3">
              <ReportForm targetType="LISTING" targetId={listing.id} label="Denunciar este anúncio" />
            </div>
          </section>
        </div>

        <aside>
          <div className="surface sticky top-24 p-5">
            <p className="hidden font-display text-3xl font-semibold text-clay sm:block">
              {formatBRL(listing.priceCents)}
            </p>
            <p className="mt-1 text-xs text-muted">
              {available
                ? "Pagamento em custódia · repasse após confirmação"
                : "Este anúncio não está disponível para compra"}
            </p>

            {isOwner ? (
              <div className="mt-4 space-y-2">
                <Link
                  href={`/anuncios/${listing.id}/editar`}
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-ink px-5 py-2.5 text-sm font-semibold text-white hover:bg-black"
                >
                  <Pencil className="size-4" /> Editar anúncio
                </Link>
                <Link
                  href="/painel?tab=anuncios"
                  className="inline-flex w-full items-center justify-center rounded-full border border-line-strong bg-paper px-5 py-2.5 text-sm font-semibold hover:border-clay hover:text-clay"
                >
                  Gerenciar no painel
                </Link>
              </div>
            ) : available ? (
              <div className="mt-4 space-y-2">
                {acceptedOffer ? (
                  <>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5 text-xs text-emerald-900">
                      Oferta aceita por{" "}
                      <strong>{formatBRL(acceptedOffer.amountCents)}</strong>. Finalize
                      a compra com esse valor.
                    </div>
                    <Link
                      href={`/checkout/${listing.id}?oferta=${acceptedOffer.id}`}
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-clay px-5 py-3 text-sm font-semibold text-white hover:bg-clay-dark"
                    >
                      Comprar por {formatBRL(acceptedOffer.amountCents)}
                      <ArrowRight className="size-4" />
                    </Link>
                  </>
                ) : (
                  <Link
                    href={`/checkout/${listing.id}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-clay px-5 py-3 text-sm font-semibold text-white hover:bg-clay-dark"
                  >
                    Comprar agora <ArrowRight className="size-4" />
                  </Link>
                )}

                {conversation ? (
                  <Link
                    href={`/mensagens/${conversation.id}`}
                    className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-line-strong bg-paper px-5 py-2.5 text-sm font-semibold hover:border-clay hover:text-clay"
                  >
                    <MessageCircle className="size-4" /> Abrir conversa
                  </Link>
                ) : (
                  <form action={startConversationAction}>
                    <input type="hidden" name="listingId" value={listing.id} />
                    <SubmitButton
                      className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-line-strong bg-paper px-5 py-2.5 text-sm font-semibold hover:border-clay hover:text-clay disabled:opacity-60"
                      pendingText="Abrindo..."
                    >
                      <MessageCircle className="size-4" /> Perguntar ao vendedor
                    </SubmitButton>
                  </form>
                )}

                <form action={toggleFavoriteAction}>
                  <input type="hidden" name="listingId" value={listing.id} />
                  <input
                    type="hidden"
                    name="returnTo"
                    value={`/anuncios/${listing.id}`}
                  />
                  <SubmitButton
                    className={`inline-flex w-full items-center justify-center gap-2 rounded-full border px-5 py-2.5 text-sm font-semibold transition ${
                      favorited
                        ? "border-clay/30 bg-clay-soft text-clay"
                        : "border-line-strong bg-paper hover:border-clay hover:text-clay"
                    }`}
                    pendingText="..."
                  >
                    <Heart
                      className="size-4"
                      fill={favorited ? "currentColor" : "none"}
                    />
                    {favorited ? "Salvo nos favoritos" : "Salvar nos favoritos"}
                  </SubmitButton>
                </form>
              </div>
            ) : (
              <div className="mt-4">
                <EmptyState
                  title="Indisponível"
                  description="O anúncio pode ter sido vendido ou pausado. Veja outros achados."
                  action={
                    <Link href="/" className="text-sm font-semibold text-clay hover:underline">
                      Explorar vitrine
                    </Link>
                  }
                />
              </div>
            )}

            <div className="mt-4 space-y-2.5 border-t border-line pt-4 text-xs text-muted">
              <p className="flex items-center gap-2">
                <ShieldCheck className="size-4 text-moss" />
                Pagamento liberado só após sua confirmação
              </p>
              <p className="flex items-center gap-2">
                <Truck className="size-4 text-moss" />
                Frete fixo por região no checkout
              </p>
              <p className="flex items-center gap-2">
                <MessageCircle className="size-4 text-moss" />
                Chat com contato protegido
              </p>
            </div>

            {user && !isOwner && listing.acceptsOffers && !acceptedOffer ? (
              <div className="mt-4 border-t border-line pt-4">
                <p className="mb-2 text-xs font-bold uppercase tracking-[0.12em] text-muted">
                  Negociar
                </p>
                <MakeOfferForm listingId={listing.id} priceCents={listing.priceCents} />
              </div>
            ) : null}
          </div>
        </aside>
      </div>

      {similar.length > 0 ? (
        <section className="mt-14">
          <h2 className="font-display text-2xl font-semibold">Mais em {listing.category.name}</h2>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-4">
            {similar.map((item) => (
              <ListingCard key={item.id} listing={item} returnTo={`/anuncios/${listing.id}`} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
