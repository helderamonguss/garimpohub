import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, XCircle } from "lucide-react";

export const metadata: Metadata = { title: "Verificação de e-mail" };

export default async function VerifyEmailPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string }>;
}) {
  const { status } = await searchParams;
  const ok = status === "ok";

  return (
    <div className="container-page flex min-h-[55vh] items-center justify-center py-12">
      <div className="surface w-full max-w-md p-7 text-center">
        {ok ? (
          <CheckCircle2 className="mx-auto size-12 text-emerald-600" />
        ) : (
          <XCircle className="mx-auto size-12 text-red-600" />
        )}
        <h1 className="mt-4 font-display text-2xl font-semibold">
          {ok ? "E-mail verificado!" : "Link inválido ou expirado"}
        </h1>
        <p className="mt-2 text-sm leading-relaxed text-muted">
          {ok
            ? "Sua conta ganhou o selo de e-mail verificado. Isso aumenta a confiança de compradores e vendedores."
            : "O link pode ter sido usado ou expirado. Entre no painel e gere um novo link de verificação."}
        </p>
        <Link
          href="/painel"
          className="mt-6 inline-flex rounded-full bg-clay px-5 py-2.5 text-sm font-semibold text-white hover:bg-clay-dark"
        >
          Ir para o painel
        </Link>
      </div>
    </div>
  );
}
