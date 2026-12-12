import { z } from "zod";
import { BRAZILIAN_STATES } from "@/lib/utils";
import { parseBRLToCents } from "@/lib/money";

const UF_SET = new Set(BRAZILIAN_STATES.map((state) => state.uf));
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

export const emailSchema = z
  .string()
  .trim()
  .toLowerCase()
  .max(254, "E-mail muito longo")
  .regex(EMAIL_RE, "Informe um e-mail válido");

export const passwordSchema = z
  .string()
  .min(8, "A senha precisa ter ao menos 8 caracteres")
  .max(128, "A senha pode ter no máximo 128 caracteres");

const nameSchema = z
  .string()
  .trim()
  .min(2, "Informe seu nome")
  .max(80, "Nome muito longo");

const ufSchema = z
  .string()
  .trim()
  .toUpperCase()
  .refine((uf) => UF_SET.has(uf as never), "UF inválida");

const citySchema = z
  .string()
  .trim()
  .min(2, "Informe a cidade")
  .max(80, "Cidade muito longa");

const cepSchema = z
  .string()
  .trim()
  .regex(/^\d{5}-?\d{3}$/, "CEP inválido")
  .transform((cep) => (cep.includes("-") ? cep : `${cep.slice(0, 5)}-${cep.slice(5)}`));

export const registerSchema = z.object({
  name: nameSchema,
  email: emailSchema,
  password: passwordSchema,
  city: citySchema,
  state: ufSchema,
});

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Informe a senha"),
});

export const listingSchema = z.object({
  title: z
    .string()
    .trim()
    .min(8, "Título muito curto (mínimo 8 caracteres)")
    .max(120, "Título muito longo"),
  description: z
    .string()
    .trim()
    .min(30, "Descreva o item com ao menos 30 caracteres")
    .max(4000, "Descrição muito longa"),
  categoryId: z.string().trim().min(1, "Selecione uma categoria"),
  condition: z.enum(["NEW", "LIKE_NEW", "USED"], {
    message: "Selecione a condição",
  }),
  price: z.string().trim().min(1, "Informe o preço"),
  quantity: z.coerce
    .number()
    .int("Quantidade inválida")
    .min(1, "Mínimo de 1 unidade")
    .max(99, "Máximo de 99 unidades"),
  city: citySchema,
  state: ufSchema,
  cep: z.union([z.literal(""), cepSchema]).optional(),
  acceptsOffers: z.coerce.boolean().default(true),
  acceptsPickup: z.coerce.boolean().default(true),
  acceptsShipping: z.coerce.boolean().default(true),
});

export const messageSchema = z.object({
  body: z
    .string()
    .trim()
    .min(1, "Escreva uma mensagem")
    .max(1000, "Mensagem muito longa (máximo 1000 caracteres)"),
});

export const offerSchema = z.object({
  amount: z.string().trim().min(1, "Informe um valor"),
  message: z
    .string()
    .trim()
    .max(500, "Mensagem muito longa")
    .optional()
    .or(z.literal("")),
});

export const reviewSchema = z.object({
  rating: z.coerce.number().int().min(1, "Nota mínima 1").max(5, "Nota máxima 5"),
  comment: z
    .string()
    .trim()
    .min(5, "Escreva um comentário curto")
    .max(1000, "Comentário muito longo"),
});

export const reportSchema = z.object({
  targetType: z.enum(["LISTING", "USER", "MESSAGE"]),
  targetId: z.string().trim().min(1),
  reason: z.enum([
    "FRAUD",
    "COUNTERFEIT",
    "PROHIBITED_ITEM",
    "SPAM",
    "OFFENSIVE",
    "HARASSMENT",
    "OTHER",
  ]),
  details: z
    .string()
    .trim()
    .max(2000, "Detalhes muito longos")
    .optional()
    .or(z.literal("")),
});

export const disputeSchema = z.object({
  reason: z
    .string()
    .trim()
    .min(5, "Resuma o problema")
    .max(160, "Motivo muito longo"),
  details: z
    .string()
    .trim()
    .min(20, "Detalhe o problema (mínimo 20 caracteres)")
    .max(2000, "Detalhes muito longos"),
});

export const checkoutSchema = z.object({
  listingId: z.string().trim().min(1),
  quantity: z.coerce.number().int().min(1).max(99),
  fulfillment: z.enum(["SHIPPING", "PICKUP"]),
  paymentMethod: z.enum(["PIX", "CARD", "DIRECT"]),
  offerId: z.string().trim().optional().or(z.literal("")),
  idempotencyKey: z.string().trim().min(8).max(80),
  shipName: z.string().trim().max(80).optional().or(z.literal("")),
  shipCep: z.string().trim().max(9).optional().or(z.literal("")),
  shipStreet: z.string().trim().max(160).optional().or(z.literal("")),
  shipNumber: z.string().trim().max(20).optional().or(z.literal("")),
  shipComplement: z.string().trim().max(80).optional().or(z.literal("")),
  shipDistrict: z.string().trim().max(80).optional().or(z.literal("")),
  shipCity: z.string().trim().max(80).optional().or(z.literal("")),
  shipState: z.string().trim().max(2).optional().or(z.literal("")),
});

export const searchParamsSchema = z.object({
  q: z.string().trim().max(80).optional(),
  category: z.string().trim().max(60).optional(),
  condition: z.enum(["NEW", "LIKE_NEW", "USED"]).optional(),
  min: z.string().trim().optional(),
  max: z.string().trim().optional(),
  state: z.string().trim().length(2).optional(),
  sort: z.enum(["recent", "price_asc", "price_desc"]).default("recent"),
  page: z.coerce.number().int().min(1).max(500).default(1),
});

export function firstIssue(error: z.ZodError): string {
  return error.issues[0]?.message ?? "Dados inválidos";
}

export function parsePriceOrError(raw: string): number | string {
  const cents = parseBRLToCents(raw);
  if (cents === null) return "Preço inválido. Use, por exemplo, 129,90";
  return cents;
}

export function isValidUF(uf: string): boolean {
  return UF_SET.has(uf.toUpperCase() as never);
}
