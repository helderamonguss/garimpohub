"use client";

import { useActionState } from "react";
import { resendVerificationAction } from "@/actions/auth";
import type { FormState } from "@/lib/form";
import { Alert } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

const initialState: FormState = {};

export function ResendVerification() {
  const [state, formAction] = useActionState(resendVerificationAction, initialState);

  return (
    <div className="space-y-2">
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}
      {!state.success ? (
        <form action={formAction}>
          <SubmitButton
            className="rounded-full border border-amber-300 bg-amber-100 px-3.5 py-1.5 text-xs font-semibold text-amber-900 hover:bg-amber-200 disabled:opacity-60"
            pendingText="Gerando..."
          >
            Reenviar link de verificação
          </SubmitButton>
        </form>
      ) : null}
    </div>
  );
}
