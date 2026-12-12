"use client";

import { useActionState } from "react";
import { shipOrderAction } from "@/actions/orders";
import type { FormState } from "@/lib/form";
import { Alert, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

const initialState: FormState = {};

export function ShipOrderForm({ orderId }: { orderId: string }) {
  const [state, formAction] = useActionState(shipOrderAction, initialState);

  if (state.success) return <Alert tone="success">{state.success}</Alert>;

  return (
    <form action={formAction} className="space-y-2.5">
      <input type="hidden" name="orderId" value={orderId} />
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      <label htmlFor="trackingCode" className="label">
        Código de rastreio
      </label>
      <input
        id="trackingCode"
        name="trackingCode"
        required
        minLength={4}
        maxLength={80}
        placeholder="Ex.: BR123456789BR"
        className={inputClass}
      />
      <SubmitButton
        className="w-full rounded-full bg-moss px-4 py-2.5 text-sm font-semibold text-white hover:bg-moss/90 disabled:opacity-60"
        pendingText="Marcando..."
      >
        Marcar como enviado
      </SubmitButton>
      <p className="text-[11px] text-muted">
        O comprador é notificado pelo painel. Use um rastreio real para reduzir disputas.
      </p>
    </form>
  );
}
