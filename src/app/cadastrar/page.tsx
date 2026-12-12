import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { BadgeCheck, HeartHandshake, ShieldCheck } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { AuthForm } from "@/components/auth-form";

export const metadata: Metadata = { title: "Criar conta" };

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const user = await getSessionUser();
  if (user) redirect("/painel");

  const { next } = await searchParams;

  return (
    <div className="container-page py-10 sm:py-16">
      <div className="mx-auto grid max-w-4xl gap-8 lg:grid-cols-[0.95fr_1fr]">
        <div className="order-2 lg:order-1">
          <div className="surface h-full bg-clay-soft/40 p-6 sm:p-8">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay">
              Por que garimpar aqui
            </p>
            <h2 className="mt-2 font-display text-2xl font-semibold">
              Um marketplace feito para a confiança.
            </h2>
            <ul className="mt-6 space-y-5 text-sm">
              <li className="flex gap-3">
                <ShieldCheck className="mt-0.5 size-5 shrink-0 text-moss" />
                <div>
                  <p className="font-semibold">Pagamento em custódia</p>
                  <p className="mt-0.5 text-muted">
                    O vendedor só recebe depois que você confirma o recebimento.
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <BadgeCheck className="mt-0.5 size-5 shrink-0 text-moss" />
                <div>
                  <p className="font-semibold">Reputação de verdade</p>
                  <p className="mt-0.5 text-muted">
                    Avaliações mútuas depois de cada pedido concluído.
                  </p>
                </div>
              </li>
              <li className="flex gap-3">
                <HeartHandshake className="mt-0.5 size-5 shrink-0 text-moss" />
                <div>
                  <p className="font-semibold">Combine do seu jeito</p>
                  <p className="mt-0.5 text-muted">
                    Envio pela plataforma ou retirada em mãos, você escolhe.
                  </p>
                </div>
              </li>
            </ul>
            <div className="mt-8 rounded-2xl border border-line bg-paper p-4 text-xs leading-relaxed text-muted">
              <p className="font-semibold text-ink">Conta gratuita</p>
              <p className="mt-1">
                Anunciar é grátis. A plataforma cobra 8% apenas quando a venda é
                concluída com pagamento protegido (mín. R$ 1,49).
              </p>
            </div>
          </div>
        </div>

        <div className="order-1 mx-auto w-full max-w-md lg:order-2">
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-clay">
            Comece agora
          </p>
          <h1 className="mt-2 font-display text-3xl font-semibold tracking-tight sm:text-4xl">
            Criar sua conta
          </h1>
          <p className="mt-2 mb-7 text-sm text-muted">
            Leva menos de um minuto. Depois é só garimpar.
          </p>
          <div className="surface p-5 sm:p-7">
            <AuthForm mode="register" next={next} />
          </div>
        </div>
      </div>
    </div>
  );
}
