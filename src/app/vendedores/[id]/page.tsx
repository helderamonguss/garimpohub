import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  BadgeCheck,
  CalendarDays,
  Heart,
  MapPin,
  Package,
  ShieldCheck,
  Users,
} from "lucide-react";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { formatDate, timeAgo } from "@/lib/money";
import { toggleFollowAction } from "@/actions/listings";
import { ListingCard } from "@/components/listing-card";
import { Rating, Stars } from "@/components/rating";
import { ReportForm } from "@/components/report-form";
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
  const seller = await db.user.findUnique({
    where: { id },
    select: { name: true, bio: true, city: true, state: true },
  });
  if (!seller) return { title: "Vendedor não encontrado" };

  return {
    title: seller.name,
    description:
      seller.bio ??
      `Perfil de ${seller.name} no GarimpoHub${seller.city ? ` — ${seller.city}` : ""}.`,
  };
}

export default async function SellerPage({ params }: { params: Params }) {
  const { id } = await params;
  const viewer = await getSessionUser();

  const seller = await db.user.findUnique({
    where: { id },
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
      phoneVerifiedAt: true,
      documentVerifiedAt: true,
      _count: {
        select: {
          followers: true,
          following: true,
          listings: { where: { status: "ACTIVE" } },
          sales: { where: { status: "COMPLETED" } },
        },
      },
    },
  });

  if (!seller) notFound();

  const isSelf = viewer?.id === seller.id;

  const [listings, reviews, following] = await Promise.all([
    db.listing.findMany({
      where: { sellerId: seller.id, status: "ACTIVE" },
      orderBy: { createdAt: "desc" },
      take: 12,
      include: {
        images: { orderBy: { position: "asc" }, take: 1 },
        seller: {
          select: { id: true, name: true, ratingAvg: true, ratingCount: true },
        },
      },
    }),
    db.review.findMany({
      where: { targetId: seller.id },
      orderBy: { createdAt: "desc" },
      take: 10,
      include: {
        author: { select: { id: true, name: true } },
        order: { select: { listingTitle: true, listingId: true } },
      },
    }),
    viewer && !isSelf
      ? db.follow.findUnique({
          where: {
            followerId_followingId: {
              followerId: viewer.id,
              followingId: seller.id,
            },
          },
          select: { followerId: true },
        })
      : null,
  ]);

  const location = [seller.city, seller.state].filter(Boolean).join(", ");

  return (
    <div className="container-page py-8 sm:py-10">
      <Link
        href="/"
        className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-clay"
      >
        <ArrowLeft className="size-3.5" /> Voltar à vitrine
      </Link>

      <section className="surface mt-4 overflow-hidden">
        <div className="h-24 bg-gradient-to-r from-moss via-moss to-[#5b7a5f] sm:h-28" />
        <div className="px-5 pb-5 sm:px-7 sm:pb-6">
          <div className="-mt-10 flex flex-wrap items-end justify-between gap-4">
            <div className="flex items-end gap-4">
              <Avatar
                name={seller.name}
                size={84}
                className="border-4 border-paper shadow-lift"
              />
              <div className="pb-1">
                <div className="flex flex-wrap items-center gap-2">
                  <h1 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                    {seller.name}
                  </h1>
                  {seller.emailVerifiedAt ? (
                    <Badge className="bg-emerald-100 text-emerald-900 ring-emerald-200">
                      <BadgeCheck className="size-3" /> verificado
                    </Badge>
                  ) : null}
                  {seller.documentVerifiedAt ? (
                    <Badge className="bg-sky-100 text-sky-900 ring-sky-200">
                      <ShieldCheck className="size-3" /> identidade
                    </Badge>
                  ) : null}
                  {seller.phoneVerifiedAt ? (
                    <Badge className="bg-sand text-muted ring-line">telefone</Badge>
                  ) : null}
                </div>
                <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted">
                  {location ? (
                    <span className="inline-flex items-center gap-1">
                      <MapPin className="size-3.5" /> {location}
                    </span>
                  ) : null}
                  <span className="inline-flex items-center gap-1">
                    <CalendarDays className="size-3.5" /> desde{" "}
                    {formatDate(seller.createdAt)}
                  </span>
                  <Rating
                    value={seller.ratingAvg}
                    count={seller.ratingCount}
                    showEmpty
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              {isSelf ? (
                <Link
                  href="/painel?tab=anuncios"
                  className="inline-flex items-center gap-1.5 rounded-full bg-clay px-4 py-2 text-xs font-semibold text-white hover:bg-clay-dark"
                >
                  Gerenciar meus anúncios
                </Link>
              ) : viewer ? (
                <form action={toggleFollowAction}>
                  <input type="hidden" name="followingId" value={seller.id} />
                  <SubmitButton
                    className={`inline-flex items-center gap-1.5 rounded-full border px-4 py-2 text-xs font-semibold transition disabled:opacity-60 ${
                      following
                        ? "border-moss bg-moss-soft text-moss"
                        : "border-line-strong bg-paper hover:border-clay hover:text-clay"
                    }`}
                    pendingText="..."
                  >
                    <Heart
                      className="size-3.5"
                      fill={following ? "currentColor" : "none"}
                    />
                    {following ? "Seguindo" : "Seguir vendedor"}
                  </SubmitButton>
                </form>
              ) : (
                <Link
                  href={`/entrar?next=${encodeURIComponent(`/vendedores/${seller.id}`)}`}
                  className="inline-flex items-center gap-1.5 rounded-full border border-line-strong bg-paper px-4 py-2 text-xs font-semibold hover:border-clay hover:text-clay"
                >
                  <Heart className="size-3.5" /> Seguir vendedor
                </Link>
              )}
            </div>
          </div>

          {seller.bio ? (
            <p className="mt-4 max-w-2xl text-sm leading-relaxed text-muted">
              {seller.bio}
            </p>
          ) : (
            <p className="mt-4 max-w-2xl text-sm text-muted">
              Este vendedor ainda não escreveu uma apresentação.
            </p>
          )}

          <dl className="mt-5 grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            <Stat
              icon={<Package className="size-4" />}
              label="Anúncios ativos"
              value={seller._count.listings}
            />
            <Stat
              icon={<BadgeCheck className="size-4" />}
              label="Vendas concluídas"
              value={seller._count.sales}
            />
            <Stat
              icon={<Users className="size-4" />}
              label="Seguidores"
              value={seller._count.followers}
            />
            <Stat
              icon={<Heart className="size-4" />}
              label="Seguindo"
              value={seller._count.following}
            />
          </dl>
        </div>
      </section>

      <section className="mt-9">
        <div className="mb-4 flex flex-wrap items-end justify-between gap-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay">
              Vitrine
            </p>
            <h2 className="font-display text-2xl font-semibold tracking-tight">
              Anúncios de {seller.name.split(" ")[0]}
            </h2>
          </div>
          <p className="text-xs text-muted">
            {listings.length} {listings.length === 1 ? "anúncio ativo" : "anúncios ativos"}
          </p>
        </div>

        {listings.length === 0 ? (
          <EmptyState
            title="Nenhum anúncio ativo"
            description="Este vendedor não tem itens disponíveis agora. Siga o perfil para acompanhar novidades."
            action={
              <Link
                href="/"
                className="rounded-full bg-clay px-5 py-2.5 text-sm font-semibold text-white hover:bg-clay-dark"
              >
                Explorar vitrine
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
            {listings.map((listing) => (
              <ListingCard
                key={listing.id}
                listing={listing}
                returnTo={`/vendedores/${seller.id}`}
              />
            ))}
          </div>
        )}
      </section>

      <section className="mt-10 grid gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
        <div>
          <div className="mb-4">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay">
              Reputação
            </p>
            <h2 className="font-display text-2xl font-semibold tracking-tight">
              Avaliações recebidas
            </h2>
            <p className="mt-1 text-xs text-muted">
              {seller.ratingCount > 0
                ? `Média ${seller.ratingAvg.toFixed(1)} de 5 em ${seller.ratingCount} avaliação(ões).`
                : "Ainda sem avaliações. Compre ou venda com este perfil para avaliar."}
            </p>
          </div>

          {reviews.length === 0 ? (
            <EmptyState
              title="Sem avaliações ainda"
              description="As avaliações aparecem após pedidos concluídos na plataforma."
            />
          ) : (
            <ul className="space-y-3">
              {reviews.map((review) => (
                <li
                  key={review.id}
                  className="rounded-2xl border border-line bg-paper p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <Avatar name={review.author.name} size={32} />
                      <div>
                        <Link
                          href={`/vendedores/${review.author.id}`}
                          className="text-sm font-semibold hover:text-clay"
                        >
                          {review.author.name}
                        </Link>
                        <p className="text-[10px] text-muted">
                          {timeAgo(review.createdAt)}
                        </p>
                      </div>
                    </div>
                    <Stars rating={review.rating} />
                  </div>
                  <p className="mt-2.5 text-sm leading-relaxed text-muted">
                    {review.comment}
                  </p>
                  {review.order ? (
                    <Link
                      href={`/anuncios/${review.order.listingId}`}
                      className="mt-2 inline-block text-[11px] font-medium text-clay hover:underline"
                    >
                      {review.order.listingTitle}
                    </Link>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </div>

        <aside className="space-y-4">
          <div className="surface p-4">
            <p className="flex items-center gap-1.5 text-sm font-semibold">
              <ShieldCheck className="size-4 text-moss" /> Compra protegida
            </p>
            <p className="mt-1.5 text-[11px] leading-relaxed text-muted">
              Pague pelo checkout do GarimpoHub para manter o valor em custódia.
              O repasse só acontece após você confirmar o recebimento.
            </p>
          </div>

          <div className="surface p-4">
            <p className="text-[11px] font-bold uppercase tracking-wide text-muted">
              Segurança
            </p>
            <ul className="mt-2 space-y-1.5 text-[11px] leading-relaxed text-muted">
              <li>• Converse sempre pelo chat da plataforma.</li>
              <li>• Desconfie de pedidos para pagar fora do checkout.</li>
              <li>• Confira o item antes de confirmar o recebimento.</li>
            </ul>
            {!isSelf ? (
              <div className="mt-3 border-t border-line pt-2">
                <ReportForm
                  targetType="USER"
                  targetId={seller.id}
                  label="Denunciar este perfil"
                />
              </div>
            ) : null}
          </div>
        </aside>
      </section>
    </div>
  );
}

function Stat({
  icon,
  label,
  value,
}: {
  icon: ReactNode;
  label: string;
  value: number;
}) {
  return (
    <div className="rounded-xl border border-line bg-sand/50 px-3 py-2.5">
      <dt className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted">
        <span className="text-moss">{icon}</span>
        {label}
      </dt>
      <dd className="mt-0.5 font-display text-xl font-semibold">{value}</dd>
    </div>
  );
}
