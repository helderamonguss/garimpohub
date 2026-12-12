"use client";

import { useActionState, useEffect, useRef } from "react";
import { Send } from "lucide-react";
import { sendMessageAction } from "@/actions/messages";
import type { FormState } from "@/lib/form";
import { Alert, inputClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

const initialState: FormState = {};

export function MessageForm({ conversationId }: { conversationId: string }) {
  const [state, formAction] = useActionState(sendMessageAction, initialState);
  const formRef = useRef<HTMLFormElement>(null);

  useEffect(() => {
    if (state.success) {
      formRef.current?.reset();
    }
  }, [state.success]);

  return (
    <form ref={formRef} action={formAction} className="space-y-2.5">
      <input type="hidden" name="conversationId" value={conversationId} />

      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="info">{state.success}</Alert> : null}

      <div className="flex items-end gap-2">
        <textarea
          name="body"
          rows={2}
          maxLength={1000}
          required
          placeholder="Escreva uma mensagem…"
          aria-label="Mensagem"
          className={`${inputClass} min-h-11 resize-y`}
        />
        <SubmitButton
          className="inline-flex h-11 shrink-0 items-center justify-center gap-1.5 rounded-full bg-clay px-4 text-sm font-semibold text-white transition hover:bg-clay-dark disabled:opacity-60"
          pendingText="Enviando..."
        >
          <Send className="size-4" />
          <span className="hidden sm:inline">Enviar</span>
        </SubmitButton>
      </div>

      <p className="text-[10px] leading-relaxed text-muted">
        Por segurança, telefone, e-mail, redes e links ficam ocultos até o pedido
        ser reservado ou pago. Combine tudo por aqui.
      </p>
    </form>
  );
}
