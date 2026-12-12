import Link from "next/link";
import { SearchX } from "lucide-react";

export default function NotFound() {
  return (
    <div className="container-page flex min-h-[55vh] flex-col items-center justify-center py-16 text-center">
      <SearchX className="size-12 text-clay" />
      <h1 className="mt-5 font-display text-3xl font-semibold">Achado não encontrado</h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        Este anúncio pode ter sido removido ou o endereço está incorreto. Que tal
        voltar para a vitrine?
      </p>
      <Link
        href="/"
        className="mt-6 rounded-full bg-clay px-5 py-2.5 text-sm font-semibold text-white hover:bg-clay-dark"
      >
        Voltar para a vitrine
      </Link>
    </div>
  );
}
