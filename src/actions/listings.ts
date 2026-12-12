"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireUser, getSessionUser } from "@/lib/auth";
import {
  deleteUploadedImage,
  MAX_IMAGES_PER_LISTING,
  saveListingImages,
  type SavedImage,
} from "@/lib/uploads";
import {
  firstIssue,
  listingSchema,
  parsePriceOrError,
} from "@/lib/validation";
import { ACTIVE_ORDER_STATUSES } from "@/lib/orders";
import { checkbox, formToObject, toFormError, type FormState } from "@/lib/form";

async function cleanup(saved: SavedImage[]) {
  await Promise.all(saved.map((image) => deleteUploadedImage(image.url)));
}

function parseListingForm(formData: FormData) {
  const parsed = listingSchema.safeParse({
    ...formToObject(formData),
    acceptsOffers: checkbox(formData, "acceptsOffers"),
    acceptsPickup: checkbox(formData, "acceptsPickup"),
    acceptsShipping: checkbox(formData, "acceptsShipping"),
  });

  if (!parsed.success) {
    return { error: firstIssue(parsed.error) } as const;
  }

  const price = parsePriceOrError(parsed.data.price);
  if (typeof price === "string") return { error: price } as const;

  return {
    data: {
      ...parsed.data,
      priceCents: price,
      cep: parsed.data.cep || null,
    },
  } as const;
}

function imageFiles(formData: FormData): File[] {
  return formData
    .getAll("images")
    .filter((value): value is File => value instanceof File && value.size > 0);
}

export async function createListingAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const user = await requireUser("/anunciar");
  const result = parseListingForm(formData);
  if ("error" in result) return { error: result.error };

  const category = await db.category.findUnique({
    where: { id: result.data.categoryId },
    select: { id: true },
  });
  if (!category) return { error: "Categoria inválida." };

  const files = imageFiles(formData);
  if (files.length === 0) {
    return { error: "Envie ao menos uma foto do item." };
  }
  if (files.length > MAX_IMAGES_PER_LISTING) {
    return { error: `Envie no máximo ${MAX_IMAGES_PER_LISTING} fotos.` };
  }

  let saved: SavedImage[] = [];
  try {
    saved = await saveListingImages(files, user.id);
  } catch (error) {
    return toFormError(error);
  }

  let listingId: string;
  try {
    const listing = await db.listing.create({
      data: {
        sellerId: user.id,
        categoryId: result.data.categoryId,
        title: result.data.title,
        description: result.data.description,
        condition: result.data.condition,
        priceCents: result.data.priceCents,
        quantity: result.data.quantity,
        city: result.data.city,
        state: result.data.state,
        cep: result.data.cep,
        acceptsOffers: result.data.acceptsOffers,
        acceptsPickup: result.data.acceptsPickup,
        acceptsShipping: result.data.acceptsShipping,
        images: { create: saved },
      },
      select: { id: true },
    });
    listingId = listing.id;
  } catch (error) {
    await cleanup(saved);
    return toFormError(error);
  }

  revalidatePath("/");
  revalidatePath("/painel");
  redirect(`/anuncios/${listingId}?publicado=1`);
}

export async function updateListingAction(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const listingId = String(formData.get("listingId") ?? "");
  const user = await requireUser(`/anuncios/${listingId}/editar`);

  const listing = await db.listing.findUnique({
    where: { id: listingId },
    include: { images: true },
  });
  if (!listing) return { error: "Anúncio não encontrado." };
  if (listing.sellerId !== user.id) {
    return { error: "Você só pode editar seus próprios anúncios." };
  }

  const result = parseListingForm(formData);
  if ("error" in result) return { error: result.error };

  const category = await db.category.findUnique({
    where: { id: result.data.categoryId },
    select: { id: true },
  });
  if (!category) return { error: "Categoria inválida." };

  const keepIds = new Set(
    formData
      .getAll("keepImageIds")
      .filter((value): value is string => typeof value === "string"),
  );
  const kept = listing.images.filter((image) => keepIds.has(image.id));
  const removed = listing.images.filter((image) => !keepIds.has(image.id));
  const newFiles = imageFiles(formData);

  if (kept.length + newFiles.length === 0) {
    return { error: "O anúncio precisa de ao menos uma foto." };
  }
  if (kept.length + newFiles.length > MAX_IMAGES_PER_LISTING) {
    return { error: `Máximo de ${MAX_IMAGES_PER_LISTING} fotos por anúncio.` };
  }

  let saved: SavedImage[] = [];
  try {
    saved = await saveListingImages(newFiles, user.id, kept.length);
  } catch (error) {
    return toFormError(error);
  }

  try {
    await db.$transaction(async (tx) => {
      await tx.listing.update({
        where: { id: listing.id },
        data: {
          categoryId: result.data.categoryId,
          title: result.data.title,
          description: result.data.description,
          condition: result.data.condition,
          priceCents: result.data.priceCents,
          quantity: result.data.quantity,
          city: result.data.city,
          state: result.data.state,
          cep: result.data.cep,
          acceptsOffers: result.data.acceptsOffers,
          acceptsPickup: result.data.acceptsPickup,
          acceptsShipping: result.data.acceptsShipping,
          images: {
            ...(removed.length
              ? { deleteMany: { id: { in: removed.map((image) => image.id) } } }
              : {}),
            ...(saved.length ? { create: saved } : {}),
          },
        },
      });
    });
  } catch (error) {
    await cleanup(saved);
    return toFormError(error);
  }

  await Promise.all(removed.map((image) => deleteUploadedImage(image.url)));

  revalidatePath("/");
  revalidatePath(`/anuncios/${listing.id}`);
  revalidatePath("/painel");
  redirect(`/anuncios/${listing.id}?atualizado=1`);
}

export async function setListingStatusAction(formData: FormData): Promise<void> {
  const listingId = String(formData.get("listingId") ?? "");
  const action = String(formData.get("action") ?? "");
  const user = await requireUser("/painel");

  const listing = await db.listing.findUnique({
    where: { id: listingId },
    select: { id: true, sellerId: true, quantity: true, status: true },
  });
  if (!listing || listing.sellerId !== user.id) {
    redirect("/painel?tab=anuncios&erro=Anúncio+inválido");
  }

  let nextStatus: "ACTIVE" | "PAUSED" | "REMOVED" | null = null;
  if (action === "activate") nextStatus = "ACTIVE";
  if (action === "pause") nextStatus = "PAUSED";
  if (action === "remove") nextStatus = "REMOVED";
  if (!nextStatus) {
    redirect("/painel?tab=anuncios&erro=Ação+inválida");
  }

  if (nextStatus === "ACTIVE" && listing.quantity < 1) {
    redirect(
      "/painel?tab=anuncios&erro=Reponha+o+estoque+antes+de+reativar",
    );
  }

  if (nextStatus !== "ACTIVE") {
    const activeOrders = await db.order.count({
      where: {
        listingId: listing.id,
        status: { in: ACTIVE_ORDER_STATUSES },
      },
    });
    if (activeOrders > 0) {
      redirect(
        `/painel?tab=anuncios&erro=Existem+pedidos+em+andamento+para+este+anúncio`,
      );
    }
  }

  await db.listing.update({
    where: { id: listing.id },
    data: { status: nextStatus },
  });

  revalidatePath("/");
  revalidatePath(`/anuncios/${listing.id}`);
  revalidatePath("/painel");
  redirect("/painel?tab=anuncios&atualizado=1");
}

export async function toggleFavoriteAction(formData: FormData): Promise<void> {
  const listingId = String(formData.get("listingId") ?? "");
  const returnTo = String(formData.get("returnTo") || "/");
  const user = await requireUser(returnTo);

  const listing = await db.listing.findUnique({
    where: { id: listingId },
    select: { id: true },
  });
  if (!listing) return;

  const existing = await db.favorite.findUnique({
    where: { userId_listingId: { userId: user.id, listingId } },
    select: { userId: true },
  });

  if (existing) {
    await db.favorite.delete({
      where: { userId_listingId: { userId: user.id, listingId } },
    });
  } else {
    await db.favorite.create({ data: { userId: user.id, listingId } });
  }

  revalidatePath(returnTo.startsWith("/") ? returnTo : "/");
  revalidatePath("/painel");
}

export async function toggleFollowAction(formData: FormData): Promise<void> {
  const followingId = String(formData.get("followingId") ?? "");
  const user = await getSessionUser();
  if (!user) {
    redirect(`/entrar?next=${encodeURIComponent(`/vendedores/${followingId}`)}`);
  }
  if (followingId === user.id) return;

  const target = await db.user.findUnique({
    where: { id: followingId },
    select: { id: true },
  });
  if (!target) return;

  const existing = await db.follow.findUnique({
    where: {
      followerId_followingId: { followerId: user.id, followingId },
    },
    select: { followerId: true },
  });

  if (existing) {
    await db.follow.delete({
      where: {
        followerId_followingId: { followerId: user.id, followingId },
      },
    });
  } else {
    await db.follow.create({
      data: { followerId: user.id, followingId },
    });
  }

  revalidatePath(`/vendedores/${followingId}`);
}
