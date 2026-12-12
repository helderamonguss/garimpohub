import { randomBytes } from "node:crypto";
import type { PaymentMethod } from "@prisma/client";

export interface ChargeInput {
  orderId: string;
  amountCents: number;
  method: Exclude<PaymentMethod, "DIRECT">;
  buyerEmail: string;
}

export interface ChargeResult {
  provider: string;
  providerRef: string;
  status: "PAID";
}

export interface PaymentProvider {
  readonly name: string;
  charge(input: ChargeInput): Promise<ChargeResult>;
  refund(providerRef: string): Promise<void>;
  release(providerRef: string): Promise<void>;
}

/**
 * Provedor sandbox usado em desenvolvimento. Mantém a MESMA interface de um
 * gateway real: a troca por Stripe/Mercado Pago acontece só aqui + webhook.
 */
class SandboxProvider implements PaymentProvider {
  readonly name = "sandbox";

  async charge(input: ChargeInput): Promise<ChargeResult> {
    return {
      provider: this.name,
      providerRef: `sbx_${input.orderId.slice(0, 8)}_${randomBytes(6).toString("hex")}`,
      status: "PAID",
    };
  }

  async refund(): Promise<void> {
    // No sandbox o estorno é imediato e não há chamada externa.
  }

  async release(): Promise<void> {
    // Repasse imediato simulado.
  }
}

let provider: PaymentProvider | null = null;

export function getPaymentProvider(): PaymentProvider {
  // Ponto de extensão: if (process.env.PAYMENT_PROVIDER === "stripe") ...
  provider ??= new SandboxProvider();
  return provider;
}
