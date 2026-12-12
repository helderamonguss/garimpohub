import Link from "next/link";
import { Star } from "lucide-react";
import { cn } from "@/lib/utils";

export function Rating({
  value,
  count,
  className,
  showEmpty = false,
}: {
  value: number;
  count?: number;
  className?: string;
  showEmpty?: boolean;
}) {
  if (!value && !showEmpty) {
    return (
      <span className={cn("text-xs text-muted", className)}>
        Sem avaliações ainda
      </span>
    );
  }

  return (
    <span className={cn("inline-flex items-center gap-1 text-sm", className)}>
      <Star className="size-3.5 text-gold" fill="currentColor" />
      <span className="font-semibold">{value.toFixed(1)}</span>
      {typeof count === "number" ? (
        <span className="text-xs text-muted">({count})</span>
      ) : null}
    </span>
  );
}

export function Stars({ rating, className }: { rating: number; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`${rating} de 5 estrelas`}>
      {Array.from({ length: 5 }).map((_, index) => (
        <Star
          key={index}
          className={cn(
            "size-3.5",
            index < rating ? "text-gold" : "text-line-strong",
          )}
          fill={index < rating ? "currentColor" : "none"}
        />
      ))}
    </span>
  );
}

export function SellerLink({
  id,
  name,
  rating,
  count,
}: {
  id: string;
  name: string;
  rating: number;
  count: number;
}) {
  return (
    <Link
      href={`/vendedores/${id}`}
      className="group inline-flex flex-wrap items-center gap-x-2 gap-y-1 text-sm"
    >
      <span className="font-medium text-ink group-hover:text-clay">{name}</span>
      {count > 0 ? <Rating value={rating} count={count} /> : null}
    </Link>
  );
}
