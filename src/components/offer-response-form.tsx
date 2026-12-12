"use client";

import { useActionState } from "react";
import { respondOfferAction } from "@/actions/offers";
import type { FormState } from "@/lib/form";
import { formatBRL } from "@/lib/money";
import { Alert, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

const initialState: FormState = {};

export function OfferResponseForm({
  offerId,
  amountCents,
  amountLabel = "valor",
}: {
  offerId: string;
  amountCents: number;
  amountLabel?: string;
}) {
  const [state, formAction] = useActionState(respondOfferAction, initialState);

  return (
    <form action={formAction} className="space-y-2.5">
      <input type="hidden" name="offerId" value={offerId} />
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}

      <div className="flex flex-wrap items-center gap-2">
        <SubmitButton
          name="decision"
          value="accept"
          className="rounded-full bg-moss px-4 py-2 text-xs font-semibold text-white hover:bg-moss/90 disabled:opacity-60"
          pendingText="Aceitando..."
        >
          Aceitar {amountLabel} {formatBRL(amountCents)}
        </SubmitButton>

        <SubmitButton
          name="decision"
          value="decline"
          className="rounded-full border border-line-strong bg-paper px-4 py-2 text-xs font-semibold hover:border-red-300 hover:text-red-700 disabled:opacity-60"
          pendingText="Recusando..."
        >
          Recusar
        </SubmitButton>
      </div>

      <details className="text-xs">
        <summary className="cursor-pointer font-medium text-muted hover:text-clay">
          Enviar contraproposta
        </summary>
        <div className="mt-2 flex items-end gap-2">
          <input
            name="amount"
            inputMode="decimal"
            placeholder="Valor da contraproposta"
            className={inputClass}
          />
          <SubmitButton
            name="decision"
            value="counter"
            className="shrink-0 rounded-full bg-ink px-4 py-2.5 text-xs font-semibold text-white hover:bg-black disabled:opacity-60"
            pendingText="Enviando..."
          >
            Contrapropor
          </SubmitButton>
        </div>
        <input
          name="message"
          placeholder="Mensagem (opcional)"
          className={`${inputClass} mt-2`}
        />
      </details>
    </form>
  );
}
