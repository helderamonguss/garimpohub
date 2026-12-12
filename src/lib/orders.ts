import type { OrderStatus } from "@prisma/client";

/**
 * Máquina de estados do pedido — fonte única de verdade para transições.
 * Toda action valida a transição antes de gravar.
 */
export const ORDER_TRANSITIONS: Record<OrderStatus, OrderStatus[]> = {
  PENDING_PAYMENT: ["PAID", "CANCELLED"],
  RESERVED: ["COMPLETED", "CANCELLED", "DISPUTED"],
  PAID: ["SHIPPED", "DELIVERED", "CANCELLED", "DISPUTED", "REFUNDED"],
  SHIPPED: ["DELIVERED", "DISPUTED"],
  DELIVERED: ["COMPLETED", "DISPUTED"],
  COMPLETED: [],
  CANCELLED: [],
  DISPUTED: ["COMPLETED", "REFUNDED"],
  REFUNDED: [],
};

export function canTransition(from: OrderStatus, to: OrderStatus): boolean {
  return ORDER_TRANSITIONS[from]?.includes(to) ?? false;
}

export class DomainError extends Error {
  constructor(
    message: string,
    public readonly code:
      | "VALIDATION"
      | "FORBIDDEN"
      | "NOT_FOUND"
      | "CONFLICT"
      | "RATE_LIMITED" = "VALIDATION",
  ) {
    super(message);
    this.name = "DomainError";
  }
}

export const ACTIVE_ORDER_STATUSES: OrderStatus[] = [
  "PENDING_PAYMENT",
  "RESERVED",
  "PAID",
  "SHIPPED",
  "DELIVERED",
  "DISPUTED",
];

export const ORDER_STATUS_LABEL: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "Aguardando pagamento",
  RESERVED: "Reservado (combinar)",
  PAID: "Pago — em custódia",
  SHIPPED: "Enviado",
  DELIVERED: "Entregue",
  COMPLETED: "Concluído",
  CANCELLED: "Cancelado",
  DISPUTED: "Em disputa",
  REFUNDED: "Reembolsado",
};

export const ORDER_STATUS_TONE: Record<OrderStatus, string> = {
  PENDING_PAYMENT: "bg-amber-100 text-amber-900 ring-amber-200",
  RESERVED: "bg-sky-100 text-sky-900 ring-sky-200",
  PAID: "bg-emerald-100 text-emerald-900 ring-emerald-200",
  SHIPPED: "bg-indigo-100 text-indigo-900 ring-indigo-200",
  DELIVERED: "bg-teal-100 text-teal-900 ring-teal-200",
  COMPLETED: "bg-stone-200 text-stone-800 ring-stone-300",
  CANCELLED: "bg-stone-100 text-stone-600 ring-stone-200",
  DISPUTED: "bg-red-100 text-red-900 ring-red-200",
  REFUNDED: "bg-rose-100 text-rose-900 ring-rose-200",
};

export const CONDITION_LABEL = {
  NEW: "Novo",
  LIKE_NEW: "Seminovo",
  USED: "Usado",
} as const;
