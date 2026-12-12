"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { requireUser } from "@/lib/auth";
import { DomainError } from "@/lib/orders";
import {
  cancelOrder,
  completeOrder,
  confirmDelivery,
  createOrder,
  openDispute,
  payOrder,
  resolveDispute,
  shipOrder,
} from "@/lib/services/orders";
import {
  checkoutSchema,
  disputeSchema,
  firstIssue,
} from "@/lib/validation";
import { formToObject, toFormError, type FormState } from "@/lib/form";

function failureMessage(error: unknown): string {
  if (error instanceof DomainError) return error.message;
  console.error(error);
  return "Não foi possível concluir a ação. Tente novamente.";
}

function orderPath(orderId: string, messageKey: string, message: string): string {
  return `/pedidos/${orderId}?${messageKey}=${encodeURIComponent(message)}`;
}

export async function createOrderAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const raw = formToObject(formData);
  const listingId = raw.listingId ?? "";
  const user = await requireUser(
    listingId ? `/checkout/${encodeURIComponent(listingId)}` : "/",
  );

  const parsed = checkoutSchema.safeParse(raw);
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  try {
    const { order } = await createOrder({
      buyerId: user.id,
      listingId: parsed.data.listingId,
      quantity: parsed.data.quantity,
      fulfillment: parsed.data.fulfillment,
      paymentMethod: parsed.data.paymentMethod,
      offerId: parsed.data.offerId || null,
      idempotencyKey: parsed.data.idempotencyKey,
      shipName: parsed.data.shipName,
      shipCep: parsed.data.shipCep,
      shipStreet: parsed.data.shipStreet,
      shipNumber: parsed.data.shipNumber,
      shipComplement: parsed.data.shipComplement,
      shipDistrict: parsed.data.shipDistrict,
      shipCity: parsed.data.shipCity,
      shipState: parsed.data.shipState,
    });

    revalidatePath("/painel");
    revalidatePath("/");
    redirect(`/pedidos/${order.id}?novo=1`);
  } catch (error) {
    return toFormError(error);
  }
}

export async function payOrderAction(formData: FormData): Promise<void> {
  const orderId = String(formData.get("orderId") ?? "");
  const user = await requireUser(`/pedidos/${orderId}`);

  try {
    await payOrder(orderId, user.id);
  } catch (error) {
    redirect(orderPath(orderId, "erro", failureMessage(error)));
  }

  revalidatePath(`/pedidos/${orderId}`);
  revalidatePath("/painel");
  redirect(orderPath(orderId, "ok", "Pagamento aprovado e valor em custódia."));
}

export async function cancelOrderAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const orderId = String(formData.get("orderId") ?? "");
  const user = await requireUser(`/pedidos/${orderId}`);
  const reason =
    String(formData.get("reason") ?? "").trim() || "Cancelado pelo usuário";

  try {
    await cancelOrder(orderId, user.id, reason);
  } catch (error) {
    return toFormError(error);
  }

  revalidatePath(`/pedidos/${orderId}`);
  revalidatePath("/painel");
  revalidatePath("/");
  return { success: "Pedido cancelado e estoque devolvido ao anúncio." };
}

export async function shipOrderAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const orderId = String(formData.get("orderId") ?? "");
  const user = await requireUser(`/pedidos/${orderId}`);
  const trackingCode = String(formData.get("trackingCode") ?? "");

  try {
    await shipOrder(orderId, user.id, trackingCode);
  } catch (error) {
    return toFormError(error);
  }

  revalidatePath(`/pedidos/${orderId}`);
  revalidatePath("/painel");
  redirect(orderPath(orderId, "ok", "Pedido marcado como enviado."));
}

export async function confirmDeliveryAction(formData: FormData): Promise<void> {
  const orderId = String(formData.get("orderId") ?? "");
  const user = await requireUser(`/pedidos/${orderId}`);

  try {
    await confirmDelivery(orderId, user.id);
  } catch (error) {
    redirect(orderPath(orderId, "erro", failureMessage(error)));
  }

  revalidatePath(`/pedidos/${orderId}`);
  revalidatePath("/painel");
  redirect(
    orderPath(orderId, "ok", "Recebimento confirmado. Você pode liberar o pagamento."),
  );
}

export async function completeOrderAction(formData: FormData): Promise<void> {
  const orderId = String(formData.get("orderId") ?? "");
  const user = await requireUser(`/pedidos/${orderId}`);

  try {
    await completeOrder(orderId, user.id);
  } catch (error) {
    redirect(orderPath(orderId, "erro", failureMessage(error)));
  }

  revalidatePath(`/pedidos/${orderId}`);
  revalidatePath("/painel");
  redirect(orderPath(orderId, "ok", "Pedido concluído e vendedor repassado."));
}

export async function openDisputeAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const orderId = String(formData.get("orderId") ?? "");
  const user = await requireUser(`/pedidos/${orderId}`);

  const parsed = disputeSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  try {
    await openDispute(orderId, user.id, parsed.data.reason, parsed.data.details);
  } catch (error) {
    return toFormError(error);
  }

  revalidatePath(`/pedidos/${orderId}`);
  revalidatePath("/painel");
  redirect(orderPath(orderId, "ok", "Disputa aberta. Nosso time vai analisar."));
}

export async function resolveDisputeAction(formData: FormData): Promise<void> {
  const orderId = String(formData.get("orderId") ?? "");
  const user = await requireUser(`/pedidos/${orderId}`);
  const resolution =
    String(formData.get("resolution") ?? "") === "BUYER" ? "BUYER" : "SELLER";
  const note = String(formData.get("note") ?? "");

  try {
    await resolveDispute(orderId, user.id, resolution, note);
  } catch (error) {
    redirect(orderPath(orderId, "erro", failureMessage(error)));
  }

  revalidatePath(`/pedidos/${orderId}`);
  redirect(orderPath(orderId, "ok", "Disputa resolvida."));
}
