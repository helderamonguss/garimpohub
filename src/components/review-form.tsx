"use client";

import { useActionState } from "react";
import { Star } from "lucide-react";
import { createReviewAction } from "@/actions/reviews";
import type { FormState } from "@/lib/form";
import { Alert, inputClass, labelClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

const initialState: FormState = {};

export function ReviewForm({
  orderId,
  targetName,
}: {
  orderId: string;
  targetName: string;
}) {
  const [state, formAction] = useActionState(createReviewAction, initialState);

  if (state.success) return <Alert tone="success">{state.success}</Alert>;

  return (
    <form action={formAction} className="space-y-3 rounded-xl border border-line bg-paper p-4">
      <input type="hidden" name="orderId" value={orderId} />
      {state.error ? <Alert tone="error">{state.error}</Alert> : null}

      <p className="text-sm font-semibold">
        Avaliar {targetName.split(" ")[0]}
      </p>

      <div>
        <label htmlFor={`rating-${orderId}`} className={labelClass}>
          Nota
        </label>
        <div className="flex flex-row-reverse justify-end gap-1">
          {[5, 4, 3, 2, 1].map((value) => (
            <label key={value} className="group cursor-pointer" title={`${value} estrela(s)`}>
              <input
                type="radio"
                name="rating"
                value={value}
                defaultChecked={value === 5}
                className="peer sr-only"
              />
              <Star className="size-7 text-line-strong transition peer-checked:fill-gold peer-checked:text-gold group-hover:text-gold" />
            </label>
          ))}
        </div>
        <p className="mt-1 text-[11px] text-muted">5 = excelente, 1 = muito ruim</p>
      </div>

      <div>
        <label htmlFor={`comment-${orderId}`} className={labelClass}>
          Comentário
        </label>
        <textarea
          id={`comment-${orderId}`}
          name="comment"
          required
          minLength={5}
          maxLength={1000}
          rows={3}
          placeholder="Como foi a comunicação, o envio e o item?"
          className={inputClass}
        />
      </div>

      <SubmitButton
        className="w-full rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white hover:bg-black disabled:opacity-60"
        pendingText="Enviando..."
      >
        Enviar avaliação
      </SubmitButton>
    </form>
  );
}
