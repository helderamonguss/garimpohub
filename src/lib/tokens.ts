import { createHmac, randomBytes } from "node:crypto";

function getSecret(): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error(
      "SESSION_SECRET ausente ou curto demais (mínimo 32 caracteres).",
    );
  }
  return secret;
}

/** HMAC impede que um vazamento do banco permita reutilizar tokens. */
export function hashToken(token: string): string {
  return createHmac("sha256", getSecret()).update(token).digest("hex");
}

export function createRawToken(): string {
  return randomBytes(32).toString("base64url");
}
