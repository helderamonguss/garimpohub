"use client";

import { resolveDisputeAction } from "@/actions/orders";
import { inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

export function ResolveDisputeForm({ orderId }: { orderId: string }) {
  return (
    <form action={resolveDisputeAction} className="space-y-2.5 rounded-xl border border-line bg-sand/70 p-3">
      <input type="hidden" name="orderId" value={orderId} />
      <p className="text-xs font-bold uppercase tracking-wide text-muted">
        Resolução (admin)
      </p>
      <select name="resolution" required defaultValue="" className={inputClass}>
        <option value="" disabled>Selecione</option>
        <option value="BUYER">Reembolsar o comprador</option>
        <option value="SELLER">Liberar o valor ao vendedor</option>
      </select>
      <textarea
        name="note"
        rows={2}
        maxLength={1000}
        placeholder="Justificativa interna/visível"
        className={inputClass}
      />
      <SubmitButton
        className="w-full rounded-full bg-ink px-4 py-2 text-xs font-semibold text-white hover:bg-black disabled:opacity-60"
        pendingText="Resolvendo..."
      >
        Resolver disputa
      </SubmitButton>
    </form>
  );
}
