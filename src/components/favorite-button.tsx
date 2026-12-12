"use client";

import { Heart } from "lucide-react";
import { toggleFavoriteAction } from "@/actions/listings";
import { SubmitButton } from "@/components/submit-button";
import { cn } from "@/lib/utils";

export function FavoriteButton({
  listingId,
  favorited,
  returnTo,
  className,
}: {
  listingId: string;
  favorited: boolean;
  returnTo: string;
  className?: string;
}) {
  return (
    <form action={toggleFavoriteAction}>
      <input type="hidden" name="listingId" value={listingId} />
      <input type="hidden" name="returnTo" value={returnTo} />
      <SubmitButton
        aria-label={favorited ? "Remover dos favoritos" : "Salvar nos favoritos"}
        title={favorited ? "Remover dos favoritos" : "Salvar nos favoritos"}
        pendingText=""
        className={cn(
          "inline-flex size-9 items-center justify-center rounded-full border border-line bg-paper/95 text-muted shadow-sm backdrop-blur transition hover:scale-105 hover:text-clay",
          favorited && "border-clay/30 bg-clay-soft text-clay",
          className,
        )}
      >
        <Heart className="size-4" fill={favorited ? "currentColor" : "none"} />
      </SubmitButton>
    </form>
  );
}
