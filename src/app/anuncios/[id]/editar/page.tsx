import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ListingForm } from "@/components/listing-form";

export const metadata: Metadata = { title: "Editar anúncio" };
export const dynamic = "force-dynamic";

export default async function EditListingPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const user = await requireUser(`/anuncios/${id}/editar`);

  const listing = await db.listing.findUnique({
    where: { id },
    include: { images: { orderBy: { position: "asc" } } },
  });
  if (!listing || listing.sellerId !== user.id) notFound();

  const categories = await db.category.findMany({ orderBy: { position: "asc" } });

  return (
    <div className="container-page py-10">
      <div className="mb-7">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay">
          Editar anúncio
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Afine os detalhes do achado.
        </h1>
        <p className="mt-2 text-sm text-muted">
          Alterações de preço e descrição valem imediatamente para novos compradores.
        </p>
      </div>
      <ListingForm categories={categories} listing={listing} />
    </div>
  );
}
