import Image from "next/image";
import Link from "next/link";
import { MapPin } from "lucide-react";
import type { Listing, ListingImage, User } from "@prisma/client";
import { CONDITION_LABEL } from "@/lib/orders";
import { formatBRL, timeAgo } from "@/lib/money";
import { FavoriteButton } from "@/components/favorite-button";
import { Rating } from "@/components/rating";

export type ListingCardData = Listing & {
  images: ListingImage[];
  seller: Pick<User, "id" | "name" | "ratingAvg" | "ratingCount">;
};

export function ListingCard({
  listing,
  favorited = false,
  returnTo = "/",
}: {
  listing: ListingCardData;
  favorited?: boolean;
  returnTo?: string;
}) {
  const image = listing.images[0];

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-2xl border border-line bg-paper transition hover:-translate-y-0.5 hover:border-line-strong hover:shadow-lift">
      <Link
        href={`/anuncios/${listing.id}`}
        className="relative block aspect-[4/3] overflow-hidden bg-clay-soft/40"
      >
        {image ? (
          <Image
            src={image.url}
            alt={image.alt ?? listing.title}
            fill
            sizes="(max-width: 640px) 50vw, (max-width: 1024px) 33vw, 25vw"
            className="object-cover transition duration-500 group-hover:scale-[1.03]"
          />
        ) : (
          <span className="grid h-full place-items-center text-sm text-muted">
            Sem foto
          </span>
        )}
        <span className="absolute top-3 left-3 rounded-full bg-paper/95 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-ink shadow-sm">
          {CONDITION_LABEL[listing.condition]}
        </span>
      </Link>

      <div className="absolute top-3 right-3">
        <FavoriteButton
          listingId={listing.id}
          favorited={favorited}
          returnTo={returnTo}
        />
      </div>

      <div className="flex flex-1 flex-col gap-1.5 p-3.5">
        <p className="font-display text-lg font-semibold tracking-tight">
          {formatBRL(listing.priceCents)}
        </p>
        <Link
          href={`/anuncios/${listing.id}`}
          className="line-clamp-2 text-sm leading-snug font-medium text-ink hover:text-clay"
        >
          {listing.title}
        </Link>
        <div className="mt-auto flex items-center justify-between gap-2 pt-2 text-xs text-muted">
          <span className="inline-flex min-w-0 items-center gap-1">
            <MapPin className="size-3 shrink-0" />
            <span className="truncate">
              {listing.city}, {listing.state}
            </span>
          </span>
          <span className="shrink-0">{timeAgo(listing.createdAt)}</span>
        </div>
        <div className="flex items-center justify-between gap-2 border-t border-line pt-2">
          <Link
            href={`/vendedores/${listing.seller.id}`}
            className="truncate text-xs text-muted hover:text-clay"
          >
            {listing.seller.name}
          </Link>
          <Rating
            value={listing.seller.ratingAvg}
            count={listing.seller.ratingCount}
            showEmpty
            className="text-xs"
          />
        </div>
      </div>
    </article>
  );
}
