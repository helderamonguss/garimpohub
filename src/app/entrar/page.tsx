import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ShieldCheck, Sparkles, Star, Truck } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Entrar" };

function SidePanel() {
  return (
    <div className="relative hidden overflow-hidden rounded-3xl bg-moss p-10 text-white lg:flex lg:flex-col lg:justify-between">
      <div
        aria-hidden
        className="absolute -top-20 -right-20 size-72 rounded-full bg-white/10 blur-2xl"
      />
      <div className="relative">
        <p className="inline-flex items-center gap-2 rounded-full bg-white/10 px-3 py-1 text-xs font-semibold">
          <Sparkles className="size-3.5" /> bem-vindo de volta
        </p>
        <h2 className="mt-6 font-display text-3xl leading-tight font-semibold">
          O próximo achado pode estar a uma conversa de distância.
        </h2>
        <p className="mt-4 max-w-sm text-sm leading-relaxed text-white/75">
          Seu painel reúne anúncios, pedidos, ofertas e conversas. Tudo com
          pagamento protegido e reputação real.
        </p>
      </div>
      <ul className="relative mt-10 space-y-3 text-sm text-white/80">
        <li className="flex items-center gap-2.5">
          <ShieldCheck className="size-4 text-gold" /> Custódia do pagamento
        </li>
        <li className="flex items-center gap-2.5">
          <Truck className="size-4 text-gold" /> Frete calculado no checkout
        </li>
        <li className="flex items-center gap-2.5">
          <Star className="size-4 text-gold" /> Avaliações mútuas após a entrega
        </li>
      </ul>
    </div>
  );
}

export default async function LoginPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getSessionUser();
  if (user) redirect("/painel");

  const { next } = await searchParams;

  return (
    <div className="container-page py-10 sm:py-16">
      <div className="grid gap-8 lg:grid-cols-[1fr_0.9fr]">
        <div className="mx-auto w-full max-w-md">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay">
            Sua conta
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Entrar no GarimpoHub
          </h1>
          <p className="mt-2 mb-7 text-sm text-muted">
            Acesse para comprar, vender e acompanhar seus pedidos.
          </p>
          <div className="surface p-5 sm:p-7">
            <AuthForm mode="login" next={next} />
          </div>
          <p className="mt-4 text-center text-xs text-muted">
            Problemas para entrar? Em breve teremos recuperação de senha por e-mail.
          </p>
          <p className="mt-2 text-center text-xs">
            <Link href="/" className="text-muted link-underline hover:text-clay">
              Voltar para a vitrine
            </Link>
          </p>
        </div>
        <SidePanel />
      </div>
    </div>
  );
}
