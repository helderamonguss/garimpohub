import Link from "next/link";
import { ShieldCheck, Sparkles } from "lucide-react";

export function SiteFooter() {
  return (
    <footer className="mt-20 border-t border-line bg-paper/70">
      <div className="container-page grid gap-10 py-12 sm:grid-cols-2 lg:grid-cols-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="grid size-8 place-items-center rounded-lg bg-clay text-white">
              <Sparkles className="size-4" />
            </span>
            <span className="font-display text-lg font-semibold">
              garimpo<span className="text-clay">hub</span>
            </span>
          </div>
          <p className="mt-3 max-w-xs text-sm leading-relaxed text-muted">
            O marketplace de quem gosta de garimpar. Compre e venda entre pessoas,
            com pagamento em custódia e reputação de verdade.
          </p>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
            Explorar
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li><Link className="hover:text-clay" href="/">Todos os anúncios</Link></li>
            <li><Link className="hover:text-clay" href="/anunciar">Vender um item</Link></li>
            <li><Link className="hover:text-clay" href="/entrar">Entrar</Link></li>
            <li><Link className="hover:text-clay" href="/cadastrar">Criar conta</Link></li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
            Segurança
          </p>
          <ul className="mt-3 space-y-2 text-sm">
            <li className="flex items-center gap-2 text-muted">
              <ShieldCheck className="size-4 text-moss" /> Pagamento em custódia
            </li>
            <li className="text-muted">Repasse ao vendedor após confirmação</li>
            <li className="text-muted">Chat com proteção de contato</li>
            <li className="text-muted">Disputas e denúncias</li>
          </ul>
        </div>

        <div>
          <p className="text-xs font-bold uppercase tracking-[0.14em] text-muted">
            Como funciona
          </p>
          <ol className="mt-3 space-y-2 text-sm text-muted">
            <li>1. O comprador paga na plataforma.</li>
            <li>2. O vendedor envia ou combina a entrega.</li>
            <li>3. O comprador confirma o recebimento.</li>
            <li>4. O vendedor recebe o repasse.</li>
          </ol>
        </div>
      </div>

      <div className="border-t border-line">
        <div className="container-page flex flex-col items-center justify-between gap-2 py-5 text-xs text-muted sm:flex-row">
          <p>© {new Date().getFullYear()} GarimpoHub. Projeto MVP.</p>
          <p>Feito para o mercado brasileiro · valores em BRL</p>
        </div>
      </div>
    </footer>
  );
}
