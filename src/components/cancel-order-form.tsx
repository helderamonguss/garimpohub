"use client";

import { useActionState } from "react";
import { cancelOrderAction } from "@/actions/orders";
import type { FormState } from "@/lib/form";
import { Alert, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

const initialState: FormState = {};

export function CancelOrderForm({
  orderId,
  label = "Cancelar pedido",
  description = "O estoque volta para o anúncio. Se já houve pagamento, ele é estornado.",
}: {
  orderId: string;
  label?: string;
  description?: string;
}) {
  const [state, formAction] = useActionState(cancelOrderAction, initialState);

  if (state.success) return <Alert tone="success">{state.success}</Alert>;

  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-xs font-medium text-red-700 underline underline-offset-2 hover:text-red-800">
        {label}
      </summary>
      <form action={formAction} className="mt-2 space-y-2 rounded-xl border border-red-200 bg-red-50/60 p-3">
        <input type="hidden" name="orderId" value={orderId} />
        {state.error ? <Alert tone="error">{state.error}</Alert> : null}
        <p className="text-[11px] leading-relaxed text-red-900/80">{description}</p>
        <textarea
          name="reason"
          rows={2}
          maxLength={280}
          placeholder="Motivo (opcional)"
          className={inputClass}
        />
        <SubmitButton
          className="w-full rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          pendingText="Cancelando..."
        >
          Confirmar cancelamento
        </SubmitButton>
      </form>
    </details>
  );
}
