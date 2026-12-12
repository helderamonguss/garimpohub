"use server";

import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { firstIssue, reviewSchema } from "@/lib/validation";
import { formToObject, toFormError, type FormState } from "@/lib/form";

export async function createReviewAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const orderId = String(formData.get("orderId") ?? "");
  const user = await requireUser(`/pedidos/${orderId}`);

  const parsed = reviewSchema.safeParse(formToObject(formData));
  if (!parsed.success) return { error: firstIssue(parsed.error) };

  const order = await db.order.findUnique({
    where: { id: orderId },
    select: {
      id: true,
      status: true,
      buyerId: true,
      sellerId: true,
    },
  });
  if (!order) return { error: "Pedido não encontrado." };
  if (order.status !== "COMPLETED") {
    return { error: "A avaliação é liberada após a conclusão do pedido." };
  }

  const targetId =
    order.buyerId === user.id
      ? order.sellerId
      : order.sellerId === user.id
        ? order.buyerId
        : null;
  if (!targetId) return { error: "Você não participa deste pedido." };

  const existing = await db.review.findUnique({
    where: { orderId_authorId: { orderId: order.id, authorId: user.id } },
    select: { id: true },
  });
  if (existing) return { error: "Você já avaliou este pedido." };

  try {
    await db.$transaction(async (tx) => {
      await tx.review.create({
        data: {
          orderId: order.id,
          authorId: user.id,
          targetId,
          rating: parsed.data.rating,
          comment: parsed.data.comment,
        },
      });

      const aggregate = await tx.review.aggregate({
        where: { targetId },
        _avg: { rating: true },
        _count: { _all: true },
      });

      await tx.user.update({
        where: { id: targetId },
        data: {
          ratingAvg: aggregate._avg.rating ?? 0,
          ratingCount: aggregate._count._all,
        },
      });
    });
  } catch (error) {
    if (
      error instanceof Prisma.PrismaClientKnownRequestError &&
      error.code === "P2002"
    ) {
      return { error: "Você já avaliou este pedido." };
    }
    return toFormError(error);
  }

  revalidatePath(`/pedidos/${orderId}`);
  revalidatePath("/painel");
  revalidatePath(`/vendedores/${targetId}`);
  return { success: "Avaliação enviada. Obrigado!" };
}
