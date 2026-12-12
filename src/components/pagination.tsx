import Link from "next/link";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { cn } from "@/lib/utils";

export function Pagination({
  page,
  totalPages,
  buildHref,
}: {
  page: number;
  totalPages: number;
  buildHref: (page: number) => string;
}) {
  if (totalPages <= 1) return null;

  const pages = Array.from({ length: totalPages }, (_, index) => index + 1).filter(
    (value) =>
      value === 1 ||
      value === totalPages ||
      Math.abs(value - page) <= 1,
  );

  return (
    <nav
      aria-label="Paginação"
      className="mt-10 flex flex-wrap items-center justify-center gap-1.5"
    >
      {page > 1 ? (
        <Link
          href={buildHref(page - 1)}
          className="inline-flex size-9 items-center justify-center rounded-full border border-line bg-paper hover:border-clay"
          aria-label="Página anterior"
        >
          <ChevronLeft className="size-4" />
        </Link>
      ) : null}

      {pages.map((value, index) => {
        const previous = pages[index - 1];
        const gap = previous && value - previous > 1;

        return (
          <span key={value} className="flex items-center gap-1.5">
            {gap ? <span className="px-1 text-xs text-muted">…</span> : null}
            <Link
              href={buildHref(value)}
              aria-current={value === page ? "page" : undefined}
              className={cn(
                "inline-flex size-9 items-center justify-center rounded-full border text-sm font-medium",
                value === page
                  ? "border-clay bg-clay text-white"
                  : "border-line bg-paper hover:border-clay",
              )}
            >
              {value}
            </Link>
          </span>
        );
      })}

      {page < totalPages ? (
        <Link
          href={buildHref(page + 1)}
          className="inline-flex size-9 items-center justify-center rounded-full border border-line bg-paper hover:border-clay"
          aria-label="Próxima página"
        >
          <ChevronRight className="size-4" />
        </Link>
      ) : null}
    </nav>
  );
}
