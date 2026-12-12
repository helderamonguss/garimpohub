import { DomainError } from "@/lib/orders";

export interface FormState {
  error?: string;
  success?: string;
}

export function toFormError(error: unknown): FormState {
  if (error instanceof DomainError) {
    return { error: error.message };
  }
  console.error(error);
  return {
    error: "Algo deu errado do nosso lado. Tente novamente em instantes.",
  };
}

/** Converte FormData em objeto simples, ignorando arquivos. */
export function formToObject(formData: FormData): Record<string, string> {
  const result: Record<string, string> = {};
  for (const [key, value] of formData.entries()) {
    if (typeof value === "string") result[key] = value;
  }
  return result;
}

export function checkbox(formData: FormData, name: string): boolean {
  const value = formData.get(name);
  return value === "on" || value === "true" || value === "1";
}
