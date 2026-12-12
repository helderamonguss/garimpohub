import { timingSafeEqual } from "node:crypto";
import {
  autoCompleteDelivered,
  expireStaleOrders,
} from "@/lib/services/orders";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function safeEqual(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Manutenção periódica do ciclo de pedidos:
 * - cancela reservas de pagamento vencidas (30 min) e devolve estoque;
 * - conclui entregas confirmadas há mais de 7 dias, liberando a custódia.
 *
 * Configure no provedor de cron (Vercel Cron, GitHub Actions, etc.):
 *   GET /api/cron/orders
 *   Authorization: Bearer $CRON_SECRET
 */
export async function GET(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return Response.json(
      { error: "CRON_SECRET não configurado." },
      { status: 503 },
    );
  }

  const authorization = request.headers.get("authorization") ?? "";
  const provided =
    authorization.replace(/^Bearer\s+/i, "") ||
    request.headers.get("x-cron-secret") ||
    "";

  if (!safeEqual(provided, secret)) {
    return Response.json({ error: "Não autorizado." }, { status: 401 });
  }

  try {
    const [cancelled, autoCompleted] = await Promise.all([
      expireStaleOrders(),
      autoCompleteDelivered(),
    ]);

    return Response.json({
      ok: true,
      cancelled,
      autoCompleted,
      ranAt: new Date().toISOString(),
    });
  } catch (error) {
    console.error("Falha no cron de pedidos", error);
    return Response.json(
      { error: "Falha ao executar a manutenção." },
      { status: 500 },
    );
  }
}
