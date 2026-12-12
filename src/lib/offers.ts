import type { OfferStatus } from "@prisma/client";

export const OFFER_STATUS_LABEL: Record<OfferStatus, string> = {
  PENDING: "Aguardando resposta",
  ACCEPTED: "Aceita",
  DECLINED: "Recusada",
  COUNTERED: "Contraproposta enviada",
  EXPIRED: "Expirada",
  USED: "Utilizada",
};

export const OFFER_STATUS_TONE: Record<OfferStatus, string> = {
  PENDING: "bg-amber-100 text-amber-900",
  ACCEPTED: "bg-emerald-100 text-emerald-900",
  DECLINED: "bg-stone-200 text-stone-700",
  COUNTERED: "bg-sky-100 text-sky-900",
  EXPIRED: "bg-stone-100 text-stone-500",
  USED: "bg-moss-soft text-moss",
};
