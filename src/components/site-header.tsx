import Link from "next/link";
import {
  ChevronDown,
  LayoutDashboard,
  LogOut,
  MessageCircle,
  Package,
  Plus,
  Search,
  ShoppingBag,
  Sparkles,
  Store,
} from "lucide-react";
import { logoutAction } from "@/actions/auth";
import type { SessionUser } from "@/lib/auth";
import { Avatar } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

function Logo() {
  return (
    <Link href="/" className="group flex items-center gap-2" aria-label="GarimpoHub — início">
      <span className="grid size-9 place-items-center rounded-xl bg-clay text-white shadow-sm transition group-hover:rotate-6">
        <Sparkles className="size-4.5" />
      </span>
      <span className="font-display text-[1.35rem] leading-none font-semibold tracking-tight">
        garimpo<span className="text-clay">hub</span>
      </span>
    </Link>
  );
}

export function SiteHeader({ user }: { user: SessionUser | null }) {
  return (
    <>
      <div className="bg-moss px-4 py-1.5 text-center text-[11px] font-medium tracking-wide text-white/90">
        Pagamento em custódia · frete grátis acima de R$ 300 · gente real, achados reais
      </div>

      <header className="sticky top-0 z-40 border-b border-line bg-sand/95 backdrop-blur">
        <div className="container-page flex h-16 items-center gap-3">
          <Logo />

          <form
            action="/"
            method="get"
            role="search"
            className="relative hidden flex-1 md:block"
          >
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              name="q"
              placeholder="O que você está garimpando?"
              aria-label="Buscar anúncios"
              className="field h-10 w-full rounded-full pl-10"
            />
          </form>

          <nav className="ml-auto flex items-center gap-1 sm:gap-2">
            <Link
              href="/painel"
              className="hidden items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-ink hover:bg-clay-soft/70 sm:inline-flex"
            >
              <Store className="size-4" />
              Painel
            </Link>

            <Link
              href="/anunciar"
              className="inline-flex items-center gap-1.5 rounded-full bg-clay px-3.5 py-2 text-sm font-semibold text-white transition hover:bg-clay-dark sm:px-4"
            >
              <Plus className="size-4" />
              <span className="hidden xs:inline sm:inline">Anunciar</span>
            </Link>

            {user ? (
              <details className="relative">
                <summary className="flex cursor-pointer list-none items-center gap-1.5 rounded-full border border-line bg-paper py-1 pr-2 pl-1 transition hover:border-line-strong [&::-webkit-details-marker]:hidden">
                  <Avatar name={user.name} size={30} />
                  <span className="hidden max-w-28 truncate text-sm font-medium sm:block">
                    {user.name.split(" ")[0]}
                  </span>
                  <ChevronDown className="size-3.5 text-muted" />
                </summary>

                <div className="surface absolute right-0 z-50 mt-2 w-60 overflow-hidden p-2">
                  <div className="border-b border-line px-3 py-2.5">
                    <p className="truncate text-sm font-semibold">{user.name}</p>
                    <p className="truncate text-xs text-muted">{user.email}</p>
                    {!user.emailVerifiedAt ? (
                      <p className="mt-1 text-[11px] font-medium text-amber-700">
                        E-mail ainda não verificado
                      </p>
                    ) : null}
                  </div>

                  <div className="py-1 text-sm">
                    <Link
                      href="/painel"
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-sand"
                    >
                      <LayoutDashboard className="size-4 text-muted" />
                      Painel
                    </Link>
                    <Link
                      href="/painel?tab=orders"
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-sand"
                    >
                      <Package className="size-4 text-muted" />
                      Meus pedidos
                    </Link>
                    <Link
                      href="/painel?tab=messages"
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-sand"
                    >
                      <MessageCircle className="size-4 text-muted" />
                      Conversas
                    </Link>
                    <Link
                      href={`/vendedores/${user.id}`}
                      className="flex items-center gap-2.5 rounded-lg px-3 py-2 hover:bg-sand"
                    >
                      <ShoppingBag className="size-4 text-muted" />
                      Meu perfil público
                    </Link>
                  </div>

                  <form action={logoutAction} className="border-t border-line pt-1">
                    <SubmitButton
                      className="flex w-full items-center gap-2.5 rounded-lg px-3 py-2 text-left text-sm text-red-700 hover:bg-red-50"
                      pendingText="Saindo..."
                    >
                      <LogOut className="size-4" />
                      Sair
                    </SubmitButton>
                  </form>
                </div>
              </details>
            ) : (
              <div className="flex items-center gap-2">
                <Link
                  href="/entrar"
                  className="hidden rounded-full px-3 py-2 text-sm font-semibold text-ink hover:text-clay sm:block"
                >
                  Entrar
                </Link>
                <Link
                  href="/cadastrar"
                  className="rounded-full border border-line-strong bg-paper px-3.5 py-2 text-sm font-semibold hover:border-clay hover:text-clay"
                >
                  Criar conta
                </Link>
              </div>
            )}
          </nav>
        </div>

        <form
          action="/"
          method="get"
          role="search"
          className="container-page pb-3 md:hidden"
        >
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted" />
            <input
              type="search"
              name="q"
              placeholder="Buscar no GarimpoHub"
              aria-label="Buscar anúncios"
              className="field h-10 w-full rounded-full pl-10"
            />
          </div>
        </form>
      </header>
    </>
  );
}
