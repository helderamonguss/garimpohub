import { NextResponse } from "next/server";
import { consumeEmailVerificationToken } from "@/lib/email-verification";

export async function GET(request: Request) {
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? "";

  let ok = false;
  try {
    ok = await consumeEmailVerificationToken(token);
  } catch (error) {
    console.error("Falha ao verificar e-mail", error);
  }

  return NextResponse.redirect(
    new URL(`/verificar-email?status=${ok ? "ok" : "invalido"}`, url.origin),
  );
}
