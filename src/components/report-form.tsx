"use client";

import { useActionState } from "react";
import { reportAction } from "@/actions/reports";
import type { FormState } from "@/lib/form";
import { Alert, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

const initialState: FormState = {};

export function ReportForm({
  targetType,
  targetId,
  label = "Denunciar",
}: {
  targetType: "LISTING" | "USER" | "MESSAGE";
  targetId: string;
  label?: string;
}) {
  const [state, formAction] = useActionState(reportAction, initialState);

  return (
    <details className="text-sm">
      <summary className="cursor-pointer text-xs text-muted underline underline-offset-2 hover:text-red-700">
        {label}
      </summary>
      <form action={formAction} className="mt-3 space-y-2.5 rounded-xl border border-line bg-sand/60 p-3">
        <input type="hidden" name="targetType" value={targetType} />
        <input type="hidden" name="targetId" value={targetId} />

        {state.error ? <Alert tone="error">{state.error}</Alert> : null}
        {state.success ? <Alert tone="success">{state.success}</Alert> : null}

        <select name="reason" required defaultValue="" className={inputClass}>
          <option value="" disabled>
            Motivo da denúncia
          </option>
          <option value="FRAUD">Golpe ou fraude</option>
          <option value="COUNTERFEIT">Produto falsificado</option>
          <option value="PROHIBITED_ITEM">Item proibido</option>
          <option value="SPAM">Spam</option>
          <option value="OFFENSIVE">Conteúdo ofensivo</option>
          <option value="HARASSMENT">Assédio</option>
          <option value="OTHER">Outro</option>
        </select>

        <textarea
          name="details"
          rows={3}
          maxLength={2000}
          placeholder="Conte o que aconteceu (opcional, mas ajuda)"
          className={inputClass}
        />

        <SubmitButton
          className="w-full rounded-full bg-red-600 px-4 py-2 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-60"
          pendingText="Enviando..."
        >
          Enviar denúncia
        </SubmitButton>
        <p className="text-[10px] text-muted">
          Denúncias são analisadas pela equipe. O denunciado não vê quem denunciou.
        </p>
      </form>
    </details>
  );
}
