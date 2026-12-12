import type { Metadata } from "next";
import { randomUUID } from "node:crypto";
import { notFound, redirect } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { CheckoutForm } from "@/components/checkout-form";

export const metadata: Metadata = { title: "Checkout" };
export const dynamic = "force-dynamic";

export default async function CheckoutPage({
  params,
  searchParams,
}: {
  params: Promise<{ listingId: string }>;
  searchParams: Promise<{ oferta?: string }>;
}) {
  const { listingId } = await params;
  const { oferta } = await searchParams;
  const user = await requireUser(`/checkout/${listingId}`);

  const listing = await db.listing.findUnique({
    where: { id: listingId },
    include: {
      images: { orderBy: { position: "asc" }, take: 1 },
      seller: { select: { id: true, name: true } },
    },
  });

  if (!listing) notFound();
  if (listing.sellerId === user.id) {
    redirect(`/anuncios/${listing.id}?erro=Você+não+pode+comprar+o+próprio+item`);
  }
  if (listing.status !== "ACTIVE" || listing.quantity < 1) {
    redirect(`/anuncios/${listing.id}?erro=Este+anúncio+não+está+disponível`);
  }

  const offer = oferta
    ? await db.offer.findFirst({
        where: {
          id: oferta,
          listingId: listing.id,
          buyerId: user.id,
          status: "ACCEPTED",
          expiresAt: { gt: new Date() },
        },
        select: { id: true, amountCents: true },
      })
    : null;

  return (
    <div className="container-page py-10">
      <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay">
            Checkout protegido
          </p>
          <h1 className="mt-1 font-display text-3xl font-semibold tracking-tight">
            Falta pouco para o achado ser seu.
          </h1>
          <p className="mt-1 text-sm text-muted">
            Confira entrega e pagamento. Você pode voltar ao anúncio antes de confirmar.
          </p>
        </div>
        <p className="inline-flex items-center gap-1.5 rounded-full border border-moss/20 bg-moss-soft px-3 py-1.5 text-xs font-semibold text-moss">
          <ShieldCheck className="size-4" /> Compra protegida
        </p>
      </div>

      <CheckoutForm
        listing={{
          id: listing.id,
          title: listing.title,
          priceCents: listing.priceCents,
          quantity: listing.quantity,
          acceptsShipping: listing.acceptsShipping,
          acceptsPickup: listing.acceptsPickup,
          city: listing.city,
          state: listing.state,
          imageUrl: listing.images[0]?.url ?? null,
          sellerName: listing.seller.name,
        }}
        offer={offer}
        idempotencyKey={randomUUID()}
        buyerName={user.name}
        buyerCity={user.city ?? ""}
        buyerState={user.state ?? ""}
      />
    </div>
  );
}
