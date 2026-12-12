"use server";

import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import {
  createSession,
  destroySession,
  getSessionUser,
  safeNextPath,
} from "@/lib/auth";
import { hashPassword, verifyPassword } from "@/lib/password";
import { checkRateLimit } from "@/lib/rate-limit";
import { createEmailVerificationLink } from "@/lib/email-verification";
import {
  firstIssue,
  loginSchema,
  registerSchema,
} from "@/lib/validation";
import { formToObject, type FormState } from "@/lib/form";

async function clientIp(): Promise<string> {
  const h = await headers();
  return (
    h.get("x-forwarded-for")?.split(",")[0]?.trim() ??
    h.get("x-real-ip") ??
    "local"
  );
}

export async function registerAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const form = formToObject(formData);

  // Honeypot: bots preenchem o campo invisível.
  if (form.website) {
    return { success: "Cadastro recebido." };
  }

  const parsed = registerSchema.safeParse(form);
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const ip = await clientIp();
  const limit = checkRateLimit(`register:${ip}`, 5, 60 * 60 * 1000);
  if (!limit.allowed) {
    return { error: "Muitas tentativas. Aguarde alguns minutos." };
  }

  const { name, email, password, city, state } = parsed.data;

  const existing = await db.user.findUnique({
    where: { email },
    select: { id: true },
  });
  if (existing) {
    return { error: "Este e-mail já está cadastrado. Tente entrar." };
  }

  const passwordHash = await hashPassword(password);

  let user;
  try {
    user = await db.user.create({
      data: { name, email, passwordHash, city, state },
      select: { id: true, email: true },
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: "Este e-mail já está cadastrado. Tente entrar." };
    }
    throw error;
  }

  const verificationUrl = await createEmailVerificationLink(user.id);
  console.info(
    `[GarimpoHub] Confirme o e-mail de ${user.email}: ${verificationUrl}`,
  );

  const h = await headers();
  await createSession(user.id, h.get("user-agent") ?? undefined);
  redirect("/painel?bemvindo=1");
}

export async function loginAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const form = formToObject(formData);
  const parsed = loginSchema.safeParse(form);
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const { email, password } = parsed.data;
  const ip = await clientIp();
  const limit = checkRateLimit(`login:${ip}:${email}`, 10, 10 * 60 * 1000);
  if (!limit.allowed) {
    return {
      error: `Muitas tentativas. Tente novamente em ${limit.retryAfterSeconds}s.`,
    };
  }

  const user = await db.user.findUnique({ where: { email } });
  const valid = user
    ? await verifyPassword(password, user.passwordHash)
    : false;

  if (!user || !valid) {
    // Mensagem genérica evita enumerar contas.
    return { error: "E-mail ou senha inválidos." };
  }

  const h = await headers();
  await createSession(user.id, h.get("user-agent") ?? undefined);
  redirect(safeNextPath(form.next));
}

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}

export async function resendVerificationAction(
  _prev: FormState,
  _formData: FormData,
): Promise<FormState> {
  const user = await getSessionUser();
  if (!user) redirect("/entrar");

  if (user.emailVerifiedAt) {
    return { success: "Seu e-mail já está verificado." };
  }

  const limit = checkRateLimit(`verify:${user.id}`, 3, 60 * 60 * 1000);
  if (!limit.allowed) {
    return { error: "Aguarde antes de pedir outro link." };
  }

  const url = await createEmailVerificationLink(user.id);
  console.info(`[GarimpoHub] Novo link de verificação: ${url}`);

  return {
    success:
      "Novo link gerado. Em desenvolvimento ele aparece no console do servidor.",
  };
}
