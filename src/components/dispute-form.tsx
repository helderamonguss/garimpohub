"use client";

import { useActionState } from "react";
import { openDisputeAction } from "@/actions/orders";
import type { FormState } from "@/lib/form";
import { Alert, inputClass, labelClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

const initialState: FormState = {};

export function DisputeForm({ orderId }: { orderId: string }) {
  const [state, formAction] = useActionState(openDisputeAction, initialState);

  if (state.success) return <Alert tone="success">{state.success}</Alert>;

  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-xs font-medium text-red-700 underline underline-offset-2 hover:text-red-800">
        Abrir disputa
      </summary>
      <form action={formAction} className="mt-2 space-y-2.5 rounded-xl border border-red-200 bg-red-50/60 p-3">
        <input type="hidden" name="orderId" value={orderId} />
        {state.error ? <Alert tone="error">{state.error}</Alert> : null}
        <p className="text-[11px] leading-relaxed text-red-900/80">
          Use a disputa se o item não chegou, veio diferente do anunciado ou não
          houve acordo. O valor continua em custódia até a análise.
        </p>
        <div>
          <label htmlFor={`reason-${orderId}`} className={labelClass}>
            Motivo
          </label>
          <select
            id={`reason-${orderId}`}
            name="reason"
            required
            defaultValue=""
            className={inputClass}
          >
            <option value="" disabled>Selecione</option>
            <option value="Item não enviado">Item não enviado</option>
            <option value="Item diferente do anúncio">Item diferente do anúncio</option>
            <option value="Item danificado">Item danificado</option>
            <option value="Não recebi o item">Não recebi o item</option>
            <option value="Outro problema">Outro problema</option>
          </select>
        </div>
        <div>
          <label htmlFor={`details-${orderId}`} className={labelClass}>
            Detalhes
          </label>
          <textarea
            id={`details-${orderId}`}
            name="details"
            required
            minLength={20}
            maxLength={2000}
            rows={4}
            placeholder="Descreva o que aconteceu, com datas e o que já tentou resolver no chat."
            className={inputClass}
          />
        </div>
        <SubmitButton
          className="w-full rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          pendingText="Abrindo..."
        >
          Abrir disputa
        </SubmitButton>
      </form>
    </details>
  );
}
