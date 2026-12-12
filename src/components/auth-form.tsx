"use client";

import Link from "next/link";
import { useActionState } from "react";
import { loginAction, registerAction } from "@/actions/auth";
import type { FormState } from "@/lib/form";
import { BRAZILIAN_STATES } from "@/lib/utils";
import { SubmitButton } from "@/components/submit-button";
import { Alert, inputClass, labelClass } from "@/components/ui";

const initialState: FormState = {};

export function AuthForm({
  mode,
  next,
}: {
  mode: "login" | "register";
  next?: string;
}) {
  const action = mode === "login" ? loginAction : registerAction;
  const [state, formAction] = useActionState(action, initialState);

  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="next" value={next ?? "/"} />
      <div className="sr-only" aria-hidden>
        <label htmlFor="website">Não preencha</label>
        <input id="website" type="text" name="website" tabIndex={-1} autoComplete="off" />
      </div>

      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}

      {mode === "register" ? (
        <div>
          <label htmlFor="name" className={labelClass}>
            Nome
          </label>
          <input
            id="name"
            name="name"
            autoComplete="name"
            required
            minLength={2}
            maxLength={80}
            placeholder="Como você quer ser chamado"
            className={inputClass}
          />
        </div>
      ) : null}

      <div>
        <label htmlFor="email" className={labelClass}>
          E-mail
        </label>
        <input
          id="email"
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="voce@email.com"
          className={inputClass}
        />
      </div>

      <div>
        <label htmlFor="password" className={labelClass}>
          Senha
        </label>
        <input
          id="password"
          name="password"
          type="password"
          autoComplete={mode === "login" ? "current-password" : "new-password"}
          required
          minLength={mode === "register" ? 8 : 1}
          maxLength={128}
          placeholder={mode === "register" ? "Mínimo de 8 caracteres" : "Sua senha"}
          className={inputClass}
        />
      </div>

      {mode === "register" ? (
        <div className="grid grid-cols-[1fr_110px] gap-3">
          <div>
            <label htmlFor="city" className={labelClass}>
              Cidade
            </label>
            <input
              id="city"
              name="city"
              autoComplete="address-level2"
              required
              placeholder="São Paulo"
              className={inputClass}
            />
          </div>
          <div>
            <label htmlFor="state" className={labelClass}>
              Estado
            </label>
            <select id="state" name="state" required defaultValue="" className={inputClass}>
              <option value="" disabled>
                UF
              </option>
              {BRAZILIAN_STATES.map((state) => (
                <option key={state.uf} value={state.uf}>
                  {state.uf}
                </option>
              ))}
            </select>
          </div>
        </div>
      ) : null}

      <SubmitButton
        className="mt-2 inline-flex w-full items-center justify-center rounded-full bg-clay px-5 py-3 text-sm font-semibold text-white transition hover:bg-clay-dark disabled:opacity-60"
        pendingText={mode === "login" ? "Entrando..." : "Criando conta..."}
      >
        {mode === "login" ? "Entrar" : "Criar minha conta"}
      </SubmitButton>

      <p className="pt-1 text-center text-sm text-muted">
        {mode === "login" ? (
          <>
            Ainda não tem conta?{" "}
            <Link href="/cadastrar" className="font-semibold text-clay link-underline">
              Cadastre-se
            </Link>
          </>
        ) : (
          <>
            Já tem conta?{" "}
            <Link
              href={next && next !== "/" ? `/entrar?next=${encodeURIComponent(next)}` : "/entrar"}
              className="font-semibold text-clay link-underline"
            >
              Entrar
            </Link>
          </>
        )}
      </p>

      {mode === "register" ? (
        <p className="text-center text-[11px] leading-relaxed text-muted">
          Ao criar a conta você aceita nossas regras de convivência e confirma ter
          mais de 18 anos para transacionar.
        </p>
      ) : null}
    </form>
  );
}
