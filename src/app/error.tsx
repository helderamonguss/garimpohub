"use client";

import { useEffect } from "react";
import Link from "next/link";
import { RotateCcw } from "lucide-react";

export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <div className="container-page flex min-h-[55vh] flex-col items-center justify-center py-16 text-center">
      <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay">
        Ops
      </p>
      <h1 className="mt-2 font-display text-3xl font-semibold">
        Algo saiu do trilho
      </h1>
      <p className="mt-2 max-w-md text-sm text-muted">
        Tivemos um problema ao carregar esta página. Tente novamente; se persistir,
        volte para a vitrine.
      </p>
      <div className="mt-6 flex gap-3">
        <button
          onClick={reset}
          className="inline-flex items-center gap-2 rounded-full bg-clay px-5 py-2.5 text-sm font-semibold text-white hover:bg-clay-dark"
        >
          <RotateCcw className="size-4" /> Tentar de novo
        </button>
        <Link
          href="/"
          className="rounded-full border border-line-strong bg-paper px-5 py-2.5 text-sm font-semibold hover:border-clay hover:text-clay"
        >
          Ir para a vitrine
        </Link>
      </div>
    </div>
  );
}
