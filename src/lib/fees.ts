/**
 * Regras de preço centralizadas no servidor.
 * O cliente nunca envia valores finais: apenas intenção (peso, frete, oferta).
 */

export const PLATFORM_FEE_BPS = 800; // 8%
export const MIN_PLATFORM_FEE_CENTS = 149; // R$ 1,49
export const FREE_SHIPPING_THRESHOLD_CENTS = 30_000; // R$ 300,00

const FLAT_SHIPPING_BY_REGION: Record<string, number> = {
  Sudeste: 1_990,
  Sul: 2_490,
  "Centro-Oeste": 2_790,
  Nordeste: 3_290,
  Norte: 3_790,
};

const REGION_BY_UF: Record<string, string> = {
  AC: "Norte", AL: "Nordeste", AP: "Norte", AM: "Norte",
  BA: "Nordeste", CE: "Nordeste", DF: "Centro-Oeste", ES: "Sudeste",
  GO: "Centro-Oeste", MA: "Nordeste", MT: "Centro-Oeste", MS: "Centro-Oeste",
  MG: "Sudeste", PA: "Norte", PB: "Nordeste", PR: "Sul", PE: "Nordeste",
  PI: "Nordeste", RJ: "Sudeste", RN: "Nordeste", RS: "Sul", RO: "Norte",
  RR: "Norte", SC: "Sul", SP: "Sudeste", SE: "Nordeste", TO: "Norte",
};

export const SHIPPING_LABEL = "Frete fixo por região (MVP)";

/**
 * Frete fixo por região do destinatário. Ponto de extensão para
 * Melhor Envio/Correios: basta trocar esta função por uma cotação real.
 */
export function quoteShippingCents(
  destinationState: string,
  subtotalCents: number,
): number {
  if (subtotalCents >= FREE_SHIPPING_THRESHOLD_CENTS) return 0;
  const region = REGION_BY_UF[destinationState.toUpperCase()] ?? "Sudeste";
  return FLAT_SHIPPING_BY_REGION[region] ?? 3_290;
}

export function calculatePlatformFeeCents(subtotalCents: number): number {
  const percentage = Math.round((subtotalCents * PLATFORM_FEE_BPS) / 10_000);
  const fee = Math.max(percentage, MIN_PLATFORM_FEE_CENTS);
  return Math.min(fee, subtotalCents);
}

export interface OrderTotals {
  subtotalCents: number;
  shippingCents: number;
  totalCents: number;
  platformFeeCents: number;
  sellerNetCents: number;
}

export function calculateOrderTotals(
  subtotalCents: number,
  shippingCents: number,
): OrderTotals {
  const platformFeeCents = calculatePlatformFeeCents(subtotalCents);
  return {
    subtotalCents,
    shippingCents,
    totalCents: subtotalCents + shippingCents,
    platformFeeCents,
    sellerNetCents: subtotalCents + shippingCents - platformFeeCents,
  };
}
