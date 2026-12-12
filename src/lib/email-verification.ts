import { db } from "@/lib/db";
import { hashToken, createRawToken } from "@/lib/tokens";

const TTL_MS = 24 * 60 * 60 * 1000;

function appUrl(): string {
  return process.env.APP_URL ?? "http://localhost:3000";
}

/**
 * Em produção, plugue aqui um provedor de e-mail (Resend/SES).
 * No MVP o link é impresso no console do servidor para não exigir SMTP.
 */
export async function createEmailVerificationLink(userId: string): Promise<string> {
  const token = createRawToken();
  await db.emailVerificationToken.create({
    data: {
      tokenHash: hashToken(token),
      userId,
      expiresAt: new Date(Date.now() + TTL_MS),
    },
  });
  return `${appUrl()}/api/auth/verify-email?token=${token}`;
}

export async function consumeEmailVerificationToken(token: string): Promise<boolean> {
  if (!token) return false;

  const record = await db.emailVerificationToken.findUnique({
    where: { tokenHash: hashToken(token) },
  });
  if (
    !record ||
    record.usedAt ||
    record.expiresAt.getTime() < Date.now()
  ) {
    return false;
  }

  await db.$transaction([
    db.emailVerificationToken.update({
      where: { id: record.id },
      data: { usedAt: new Date() },
    }),
    db.user.update({
      where: { id: record.userId },
      data: { emailVerifiedAt: new Date() },
    }),
  ]);

  return true;
}
