"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useActionState } from "react";
import { CreditCard, Handshake, Lock, QrCode, ShieldCheck, Truck } from "lucide-react";
import { createOrderAction } from "@/actions/orders";
import { quoteShippingCents } from "@/lib/fees";
import { formatBRL } from "@/lib/money";
import { BRAZILIAN_STATES } from "@/lib/utils";
import type { FormState } from "@/lib/form";
import { Alert, inputClass, labelClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

const initialState: FormState = {};

interface CheckoutListing {
  id: string;
  title: string;
  priceCents: number;
  quantity: number;
  acceptsShipping: boolean;
  acceptsPickup: boolean;
  city: string;
  state: string;
  imageUrl: string | null;
  sellerName: string;
}

export function CheckoutForm({
  listing,
  offer,
  idempotencyKey,
  buyerName,
  buyerCity,
  buyerState,
}: {
  listing: CheckoutListing;
  offer: { id: string; amountCents: number } | null;
  idempotencyKey: string;
  buyerName: string;
  buyerCity: string;
  buyerState: string;
}) {
  const [state, formAction] = useActionState(createOrderAction, initialState);

  const unitPrice = offer?.amountCents ?? listing.priceCents;
  const maxQuantity = offer ? 1 : listing.quantity;

  const [quantity, setQuantity] = useState(1);
  const [fulfillment, setFulfillment] = useState<"SHIPPING" | "PICKUP">(
    listing.acceptsShipping ? "SHIPPING" : "PICKUP",
  );
  const [paymentMethod, setPaymentMethod] = useState<"PIX" | "CARD" | "DIRECT">("PIX");
  const [shipState, setShipState] = useState(buyerState || "");

  const subtotal = unitPrice * quantity;
  const shipping =
    fulfillment === "SHIPPING" && /^[A-Z]{2}$/.test(shipState)
      ? quoteShippingCents(shipState, subtotal)
      : 0;
  const total = subtotal + shipping;

  function chooseFulfillment(next: "SHIPPING" | "PICKUP") {
    setFulfillment(next);
    if (next === "PICKUP" && paymentMethod === "DIRECT") return;
    if (next === "PICKUP") setPaymentMethod("PIX");
    if (next === "SHIPPING" && paymentMethod === "DIRECT") setPaymentMethod("PIX");
  }

  return (
    <form action={formAction} className="grid gap-8 lg:grid-cols-[minmax(0,1fr)_360px]">
      <input type="hidden" name="listingId" value={listing.id} />
      <input type="hidden" name="offerId" value={offer?.id ?? ""} />
      <input type="hidden" name="idempotencyKey" value={idempotencyKey} />

      <div className="space-y-5">
        {state.error ? <Alert tone="error">{state.error}</Alert> : null}

        <section className="surface p-5">
          <div className="flex items-start gap-4">
            <div className="relative size-20 shrink-0 overflow-hidden rounded-xl border border-line bg-clay-soft/40">
              {listing.imageUrl ? (
                <Image
                  src={listing.imageUrl}
                  alt={listing.title}
                  fill
                  sizes="80px"
                  className="object-cover"
                />
              ) : null}
            </div>
            <div className="min-w-0">
              <p className="text-xs font-bold uppercase tracking-[0.12em] text-clay">
                Você está comprando
              </p>
              <Link
                href={`/anuncios/${listing.id}`}
                className="mt-0.5 line-clamp-2 font-display text-lg font-semibold hover:text-clay"
              >
                {listing.title}
              </Link>
              <p className="mt-0.5 text-xs text-muted">
                Vendido por {listing.sellerName} · {listing.city}, {listing.state}
              </p>
              {offer ? (
                <p className="mt-1.5 inline-flex rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-800">
                  Preço negociado: {formatBRL(offer.amountCents)}
                </p>
              ) : null}
            </div>
          </div>

          <div className="mt-5 flex flex-wrap items-end justify-between gap-3 border-t border-line pt-4">
            <div>
              <label htmlFor="quantity" className={labelClass}>
                Quantidade
              </label>
              {offer ? (
                <>
                  {/* Ofertas valem para 1 unidade; o select desabilitado não é enviado. */}
                  <input type="hidden" name="quantity" value={1} />
                  <p className={`${inputClass} w-28 text-center`}>1</p>
                </>
              ) : (
                <select
                  id="quantity"
                  name="quantity"
                  value={quantity}
                  onChange={(event) => setQuantity(Number(event.target.value))}
                  className={`${inputClass} w-28`}
                >
                  {Array.from({ length: Math.min(maxQuantity, 10) }, (_, index) => index + 1).map(
                    (value) => (
                      <option key={value} value={value}>
                        {value}
                      </option>
                    ),
                  )}
                </select>
              )}
            </div>
            <p className="font-display text-2xl font-semibold">{formatBRL(unitPrice)}</p>
          </div>
        </section>

        <section className="surface p-5">
          <h2 className="font-display text-xl font-semibold">Entrega</h2>
          <div className="mt-3 grid gap-2.5 sm:grid-cols-2">
            {listing.acceptsShipping ? (
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition ${
                  fulfillment === "SHIPPING"
                    ? "border-clay bg-clay-soft/40"
                    : "border-line bg-paper hover:border-line-strong"
                }`}
              >
                <input
                  type="radio"
                  name="fulfillment"
                  value="SHIPPING"
                  checked={fulfillment === "SHIPPING"}
                  onChange={() => chooseFulfillment("SHIPPING")}
                  className="mt-0.5 accent-clay"
                />
                <span>
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Truck className="size-4" /> Receber em casa
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    Frete fixo por região do destino
                  </span>
                </span>
              </label>
            ) : null}

            {listing.acceptsPickup ? (
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition ${
                  fulfillment === "PICKUP"
                    ? "border-clay bg-clay-soft/40"
                    : "border-line bg-paper hover:border-line-strong"
                }`}
              >
                <input
                  type="radio"
                  name="fulfillment"
                  value="PICKUP"
                  checked={fulfillment === "PICKUP"}
                  onChange={() => chooseFulfillment("PICKUP")}
                  className="mt-0.5 accent-clay"
                />
                <span>
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Handshake className="size-4" /> Retirar em mãos
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    Combine local e horário pelo chat
                  </span>
                </span>
              </label>
            ) : null}
          </div>

          {fulfillment === "SHIPPING" ? (
            <div className="mt-4 grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label htmlFor="shipName" className={labelClass}>
                  Quem recebe
                </label>
                <input
                  id="shipName"
                  name="shipName"
                  required
                  defaultValue={buyerName}
                  maxLength={80}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="shipCep" className={labelClass}>
                  CEP
                </label>
                <input
                  id="shipCep"
                  name="shipCep"
                  required
                  inputMode="numeric"
                  placeholder="00000-000"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="shipState" className={labelClass}>
                  UF
                </label>
                <select
                  id="shipState"
                  name="shipState"
                  required
                  value={shipState}
                  onChange={(event) => setShipState(event.target.value)}
                  className={inputClass}
                >
                  <option value="" disabled>
                    UF
                  </option>
                  {BRAZILIAN_STATES.map((state) => (
                    <option key={state.uf} value={state.uf}>
                      {state.uf}
                    </option>
                  ))}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label htmlFor="shipStreet" className={labelClass}>
                  Rua
                </label>
                <input
                  id="shipStreet"
                  name="shipStreet"
                  required
                  maxLength={160}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="shipNumber" className={labelClass}>
                  Número
                </label>
                <input
                  id="shipNumber"
                  name="shipNumber"
                  required
                  maxLength={20}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="shipComplement" className={labelClass}>
                  Complemento
                </label>
                <input
                  id="shipComplement"
                  name="shipComplement"
                  maxLength={80}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="shipDistrict" className={labelClass}>
                  Bairro
                </label>
                <input
                  id="shipDistrict"
                  name="shipDistrict"
                  required
                  maxLength={80}
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="shipCity" className={labelClass}>
                  Cidade
                </label>
                <input
                  id="shipCity"
                  name="shipCity"
                  required
                  defaultValue={buyerCity}
                  maxLength={80}
                  className={inputClass}
                />
              </div>
            </div>
          ) : null}
        </section>

        <section className="surface p-5">
          <h2 className="font-display text-xl font-semibold">Pagamento</h2>
          <div className="mt-3 space-y-2.5">
            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition ${
                paymentMethod === "PIX"
                  ? "border-clay bg-clay-soft/40"
                  : "border-line bg-paper hover:border-line-strong"
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                value="PIX"
                checked={paymentMethod === "PIX"}
                onChange={() => setPaymentMethod("PIX")}
                className="mt-0.5 accent-clay"
              />
              <span>
                <span className="flex items-center gap-1.5 font-semibold">
                  <QrCode className="size-4" /> Pix com proteção
                </span>
                <span className="mt-0.5 block text-xs text-muted">
                  Aprovação imediata · valor fica em custódia
                </span>
              </span>
            </label>

            <label
              className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition ${
                paymentMethod === "CARD"
                  ? "border-clay bg-clay-soft/40"
                  : "border-line bg-paper hover:border-line-strong"
              }`}
            >
              <input
                type="radio"
                name="paymentMethod"
                value="CARD"
                checked={paymentMethod === "CARD"}
                onChange={() => setPaymentMethod("CARD")}
                className="mt-0.5 accent-clay"
              />
              <span>
                <span className="flex items-center gap-1.5 font-semibold">
                  <CreditCard className="size-4" /> Cartão de crédito
                </span>
                <span className="mt-0.5 block text-xs text-muted">
                  Simulado no sandbox · em produção via Stripe/Mercado Pago
                </span>
              </span>
            </label>

            {fulfillment === "PICKUP" ? (
              <label
                className={`flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 text-sm transition ${
                  paymentMethod === "DIRECT"
                    ? "border-amber-400 bg-amber-50"
                    : "border-line bg-paper hover:border-line-strong"
                }`}
              >
                <input
                  type="radio"
                  name="paymentMethod"
                  value="DIRECT"
                  checked={paymentMethod === "DIRECT"}
                  onChange={() => setPaymentMethod("DIRECT")}
                  className="mt-0.5 accent-amber-600"
                />
                <span>
                  <span className="flex items-center gap-1.5 font-semibold">
                    <Handshake className="size-4" /> Combinar com o vendedor
                  </span>
                  <span className="mt-0.5 block text-xs text-muted">
                    Pagamento fora da plataforma, em mãos. Sem custódia nem taxa.
                  </span>
                </span>
              </label>
            ) : null}
          </div>

          <p className="mt-3 flex items-start gap-1.5 rounded-lg bg-sand px-3 py-2 text-[11px] leading-relaxed text-muted">
            <Lock className="mt-0.5 size-3.5 shrink-0" />
            Ambiente sandbox: nenhum cartão é cobrado de verdade. O fluxo de
            custódia, status e repasse é real.
          </p>
        </section>
      </div>

      <aside>
        <div className="surface sticky top-24 p-5">
          <h2 className="font-display text-xl font-semibold">Resumo</h2>
          <dl className="mt-4 space-y-2 text-sm">
            <div className="flex justify-between gap-3">
              <dt className="text-muted">Subtotal</dt>
              <dd>{formatBRL(subtotal)}</dd>
            </div>
            <div className="flex justify-between gap-3">
              <dt className="text-muted">
                {fulfillment === "PICKUP" ? "Retirada em mãos" : "Frete"}
              </dt>
              <dd>{shipping === 0 ? "Grátis" : formatBRL(shipping)}</dd>
            </div>
            <div className="flex justify-between gap-3 border-t border-line pt-2 text-base font-semibold">
              <dt>Total</dt>
              <dd className="font-display text-xl">{formatBRL(total)}</dd>
            </div>
          </dl>

          {fulfillment === "SHIPPING" ? (
            <p className="mt-2 text-[11px] leading-relaxed text-muted">
              Frete fixo por região. Acima de {formatBRL(30_000)} o envio é grátis.
            </p>
          ) : null}

          <SubmitButton
            className="mt-5 w-full rounded-full bg-clay px-5 py-3 text-sm font-semibold text-white transition hover:bg-clay-dark disabled:opacity-60"
            pendingText="Criando pedido..."
          >
            {paymentMethod === "DIRECT" ? "Reservar item" : "Ir para o pagamento"}
          </SubmitButton>

          <p className="mt-3 flex items-start gap-1.5 text-[11px] leading-relaxed text-muted">
            <ShieldCheck className="mt-0.5 size-3.5 shrink-0 text-moss" />
            {paymentMethod === "DIRECT"
              ? "Ao reservar, o item sai da vitrine e vocês combinam a entrega pelo chat."
              : "O vendedor só recebe depois que você confirma o recebimento. Se algo der errado, abra uma disputa."}
          </p>

          <Link
            href={`/anuncios/${listing.id}`}
            className="mt-3 block text-center text-xs text-muted hover:text-clay"
          >
            Voltar ao anúncio
          </Link>
        </div>
      </aside>
    </form>
  );
}
