import type { Metadata } from "next";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ListingForm } from "@/components/listing-form";

export const metadata: Metadata = { title: "Anunciar item" };
export const dynamic = "force-dynamic";

export default async function NewListingPage() {
  await requireUser("/anunciar");
  const categories = await db.category.findMany({ orderBy: { position: "asc" } });

  return (
    <div className="container-page py-10">
      <div className="mb-7 max-w-2xl">
        <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay">
          Novo anúncio
        </p>
        <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
          Tire o achado da gaveta.
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          Fotos honestas, descrição completa e um preço justo vendem mais rápido.
          Você pode pausar ou remover o anúncio a qualquer momento.
        </p>
      </div>
      <ListingForm categories={categories} />
    </div>
  );
}
