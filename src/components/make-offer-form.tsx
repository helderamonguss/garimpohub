"use client";

import { useActionState } from "react";
import { makeOfferAction } from "@/actions/offers";
import type { FormState } from "@/lib/form";
import { Alert, inputClass, labelClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

const initialState: FormState = {};

export function MakeOfferForm({
  listingId,
  priceCents,
}: {
  listingId: string;
  priceCents: number;
}) {
  const [state, formAction] = useActionState(makeOfferAction, initialState);
  const minimum = Math.ceil((priceCents * 0.3) / 100);

  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="listingId" value={listingId} />
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}

      <div className="grid grid-cols-[1fr_auto] items-end gap-2">
        <div>
          <label htmlFor="offer-amount" className={labelClass}>
            Sua oferta (R$)
          </label>
          <input
            id="offer-amount"
            name="amount"
            inputMode="decimal"
            required
            placeholder="Ex.: 85,00"
            className={inputClass}
          />
        </div>
        <SubmitButton
          className="rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-60"
          pendingText="Enviando..."
        >
          Ofertar
        </SubmitButton>
      </div>
      <textarea
        name="message"
        rows={2}
        maxLength={500}
        placeholder="Mensagem para o vendedor (opcional)"
        className={inputClass}
      />
      <p className="text-[11px] leading-relaxed text-muted">
        Oferta mínima de R$ {minimum.toFixed(2).replace(".", ",")} (30% do valor).
        Oferta válida por 48h. A compra só é concluída após o aceite e o checkout.
      </p>
    </form>
  );
}
