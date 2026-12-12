import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ShieldCheck, Sparkles, Truck } from "lucide-react";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { formatBRL, parseBRLToCents } from "@/lib/money";
import { searchParamsSchema } from "@/lib/validation";
import { optionalString } from "@/lib/utils";
import { ListingCard } from "@/components/listing-card";
import { SearchFilters } from "@/components/search-filters";
import { Pagination } from "@/components/pagination";
import { EmptyState } from "@/components/ui";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 24;

type SearchParams = Promise<Record<string, string | string[] | undefined>>;

export default async function HomePage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const raw = await searchParams;
  const parsed = searchParamsSchema.safeParse({
    q: optionalString(raw.q),
    category: optionalString(raw.category),
    condition: optionalString(raw.condition),
    min: optionalString(raw.min),
    max: optionalString(raw.max),
    state: optionalString(raw.state)?.toUpperCase(),
    sort: optionalString(raw.sort),
    page: optionalString(raw.page),
  });
  const filters = parsed.success
    ? parsed.data
    : { sort: "recent" as const, page: 1 };

  const user = await getSessionUser();
  const where: Prisma.ListingWhereInput = { status: "ACTIVE" };

  if (filters.q) {
    where.OR = [
      { title: { contains: filters.q, mode: "insensitive" } },
      { description: { contains: filters.q, mode: "insensitive" } },
    ];
  }
  if (filters.category) where.category = { slug: filters.category };
  if (filters.condition) where.condition = filters.condition;
  if (filters.state) where.state = filters.state;

  let min = filters.min ? parseBRLToCents(filters.min) : null;
  let max = filters.max ? parseBRLToCents(filters.max) : null;
  if (min !== null && max !== null && min > max) [min, max] = [max, min];
  if (min !== null || max !== null) {
    where.priceCents = {
      ...(min !== null ? { gte: min } : {}),
      ...(max !== null ? { lte: max } : {}),
    };
  }

  const orderBy: Prisma.ListingOrderByWithRelationInput =
    filters.sort === "price_asc"
      ? { priceCents: "asc" }
      : filters.sort === "price_desc"
        ? { priceCents: "desc" }
        : { createdAt: "desc" };

  const [categories, total, listings, activeCount, sellerCount] =
    await Promise.all([
      db.category.findMany({ orderBy: { position: "asc" } }),
      db.listing.count({ where }),
      db.listing.findMany({
        where,
        orderBy,
        skip: (filters.page - 1) * PAGE_SIZE,
        take: PAGE_SIZE,
        include: {
          images: { orderBy: { position: "asc" }, take: 2 },
          seller: {
            select: {
              id: true,
              name: true,
              ratingAvg: true,
              ratingCount: true,
            },
          },
        },
      }),
      db.listing.count({ where: { status: "ACTIVE" } }),
      db.user.count(),
    ]);

  const favoriteIds = user
    ? new Set(
        (
          await db.favorite.findMany({
            where: { userId: user.id, listingId: { in: listings.map((item) => item.id) } },
            select: { listingId: true },
          })
        ).map((favorite) => favorite.listingId),
      )
    : new Set<string>();

  const totalPages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const categoryName = filters.category
    ? categories.find((category) => category.slug === filters.category)?.name
    : null;

  const queryParams = new URLSearchParams();
  if (filters.q) queryParams.set("q", filters.q);
  if (filters.category) queryParams.set("category", filters.category);
  if (filters.condition) queryParams.set("condition", filters.condition);
  if (filters.min) queryParams.set("min", filters.min);
  if (filters.max) queryParams.set("max", filters.max);
  if (filters.state) queryParams.set("state", filters.state);
  if (filters.sort !== "recent") queryParams.set("sort", filters.sort);

  const buildHref = (page: number) => {
    const params = new URLSearchParams(queryParams);
    if (page > 1) params.set("page", String(page));
    const query = params.toString();
    return query ? `/?${query}` : "/";
  };

  const featured = listings.filter((listing) => listing.images.length > 0).slice(0, 3);

  return (
    <>
      <section className="relative overflow-hidden border-b border-line">
        <div
          aria-hidden
          className="pointer-events-none absolute -top-32 -right-24 size-[28rem] rounded-full bg-clay-soft/60 blur-3xl"
        />
        <div className="container-page relative grid items-center gap-10 py-12 lg:grid-cols-[1.05fr_0.95fr] lg:py-16">
          <div>
            <p className="inline-flex items-center gap-2 rounded-full border border-line-strong bg-paper/70 px-3 py-1 text-xs font-semibold text-moss">
              <Sparkles className="size-3.5" />
              O garimpo é coletivo
            </p>
            <h1 className="mt-5 max-w-xl font-display text-4xl leading-[1.05] font-semibold tracking-tight sm:text-5xl lg:text-[3.4rem]">
              Achados que já têm história.
              <span className="text-clay"> Preço que faz sentido.</span>
            </h1>
            <p className="mt-4 max-w-lg text-base leading-relaxed text-muted">
              Compre e venda entre pessoas de verdade. Pague com proteção,
              converse sem expor seus dados e receba só quando tudo der certo.
            </p>

            <form
              action="/"
              method="get"
              role="search"
              className="mt-7 flex max-w-xl items-center gap-2 rounded-full border border-line-strong bg-paper p-1.5 shadow-lift"
            >
              <input
                type="search"
                name="q"
                placeholder="Câmera antiga, jaqueta jeans, sofá..."
                aria-label="Buscar anúncios"
                className="min-w-0 flex-1 bg-transparent px-3 py-2 text-sm outline-none"
              />
              <button
                type="submit"
                className="inline-flex items-center gap-2 rounded-full bg-clay px-5 py-2.5 text-sm font-semibold text-white transition hover:bg-clay-dark"
              >
                Garimpar
                <ArrowRight className="size-4" />
              </button>
            </form>

            <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2 text-xs text-muted">
              <span className="inline-flex items-center gap-1.5">
                <ShieldCheck className="size-4 text-moss" />
                Pagamento em custódia
              </span>
              <span className="inline-flex items-center gap-1.5">
                <Truck className="size-4 text-moss" />
                Frete grátis acima de {formatBRL(30_000)}
              </span>
              <span>{activeCount} anúncios ativos</span>
            </div>
          </div>

          <div className="relative hidden min-h-[340px] lg:block" aria-hidden>
            <div className="absolute top-2 right-4 w-[56%] rotate-2 overflow-hidden rounded-3xl border border-line bg-paper p-2 shadow-lift">
              <div className="relative aspect-[4/3] overflow-hidden rounded-2xl bg-clay-soft">
                {featured[0]?.images[0] ? (
                  <Image
                    src={featured[0].images[0].url}
                    alt=""
                    fill
                    sizes="360px"
                    className="object-cover"
                    priority
                  />
                ) : null}
              </div>
            </div>
            <div className="absolute bottom-2 left-0 w-[48%] -rotate-3 overflow-hidden rounded-3xl border border-line bg-paper p-2 shadow-lift">
              <div className="relative aspect-square overflow-hidden rounded-2xl bg-moss-soft">
                {featured[1]?.images[0] ? (
                  <Image
                    src={featured[1].images[0].url}
                    alt=""
                    fill
                    sizes="300px"
                    className="object-cover"
                  />
                ) : null}
              </div>
            </div>
            <div className="absolute top-1/2 right-0 z-10 flex -translate-y-1/2 items-center gap-2 rounded-2xl border border-line bg-paper px-4 py-3 shadow-lift">
              <span className="grid size-9 place-items-center rounded-full bg-moss-soft text-moss">
                <ShieldCheck className="size-5" />
              </span>
              <div>
                <p className="text-xs font-bold">Compra protegida</p>
                <p className="text-[11px] text-muted">repasse após entrega</p>
              </div>
            </div>
            <p className="absolute bottom-6 right-6 rounded-full bg-ink px-3 py-1.5 text-[11px] font-semibold text-white">
              +{sellerCount} pessoas garimpando
            </p>
          </div>
        </div>
      </section>

      <section className="border-b border-line bg-paper/50">
        <div className="container-page flex gap-2 overflow-x-auto py-4">
          <Link
            href="/"
            className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
              !filters.category
                ? "border-clay bg-clay text-white"
                : "border-line bg-paper hover:border-clay"
            }`}
          >
            Tudo
          </Link>
          {categories.map((category) => (
            <Link
              key={category.id}
              href={`/?category=${category.slug}`}
              className={`shrink-0 rounded-full border px-3.5 py-1.5 text-sm font-medium transition ${
                filters.category === category.slug
                  ? "border-clay bg-clay text-white"
                  : "border-line bg-paper hover:border-clay"
              }`}
            >
              {category.emoji} {category.name}
            </Link>
          ))}
        </div>
      </section>

      <div className="container-page py-10">
        <div className="grid gap-8 lg:grid-cols-[250px_minmax(0,1fr)]">
          <aside>
            <SearchFilters
              categories={categories}
              values={{
                category: filters.category,
                condition: filters.condition,
                min: filters.min,
                max: filters.max,
                state: filters.state,
                sort: filters.sort,
              }}
              resultCount={total}
            />
          </aside>

          <div>
            <div className="mb-5 flex flex-wrap items-end justify-between gap-2">
              <div>
                <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay">
                  {filters.q ? `Busca por “${filters.q}”` : "Vitrine"}
                </p>
                <h2 className="font-display text-2xl font-semibold tracking-tight sm:text-3xl">
                  {categoryName ?? "Achados recentes"}
                </h2>
              </div>
              <p className="text-xs text-muted">
                {total === 0
                  ? "nenhum resultado"
                  : `${total} ${total === 1 ? "anúncio" : "anúncios"}`}
              </p>
            </div>

            {listings.length === 0 ? (
              <EmptyState
                title="Nada por aqui… ainda"
                description="Tente outra busca ou remova alguns filtros. Novos achados chegam toda hora."
                action={
                  <Link
                    href="/"
                    className="rounded-full bg-clay px-5 py-2.5 text-sm font-semibold text-white hover:bg-clay-dark"
                  >
                    Ver todos os anúncios
                  </Link>
                }
              />
            ) : (
              <div className="grid grid-cols-2 gap-3 sm:gap-4 md:grid-cols-3 xl:grid-cols-4">
                {listings.map((listing) => (
                  <ListingCard
                    key={listing.id}
                    listing={listing}
                    favorited={favoriteIds.has(listing.id)}
                    returnTo={buildHref(filters.page)}
                  />
                ))}
              </div>
            )}

            <Pagination
              page={filters.page}
              totalPages={totalPages}
              buildHref={buildHref}
            />
          </div>
        </div>
      </div>
    </>
  );
}
