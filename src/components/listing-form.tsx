"use client";

import { useEffect, useRef, useState, useActionState } from "react";
import Image from "next/image";
import { ImagePlus } from "lucide-react";
import type { Category, Listing, ListingImage } from "@prisma/client";
import {
  createListingAction,
  updateListingAction,
} from "@/actions/listings";
import type { FormState } from "@/lib/form";
import { compressImageFile } from "@/lib/compress-image";
import { BRAZILIAN_STATES } from "@/lib/utils";
import { Alert, inputClass, labelClass } from "@/components/ui";
import { SubmitButton } from "@/components/submit-button";

const initialState: FormState = {};

type ListingWithImages = Listing & { images: ListingImage[] };

export function ListingForm({
  categories,
  listing,
}: {
  categories: Category[];
  listing?: ListingWithImages;
}) {
  const action = listing ? updateListingAction : createListingAction;
  const [state, formAction] = useActionState(action, initialState);
  const [previews, setPreviews] = useState<{ name: string; url: string }[]>([]);
  const [fileError, setFileError] = useState<string | null>(null);
  const [processingFiles, setProcessingFiles] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    return () => {
      previews.forEach((preview) => URL.revokeObjectURL(preview.url));
    };
  }, [previews]);

  async function handleFiles(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const files = Array.from(input.files ?? []).slice(0, 6);

    previews.forEach((preview) => URL.revokeObjectURL(preview.url));
    setPreviews([]);
    setFileError(null);

    if (files.length === 0) return;
    if (files.some((file) => file.size > 8 * 1024 * 1024)) {
      setFileError("Cada foto pode ter no máximo 8 MB.");
      input.value = "";
      return;
    }

    setProcessingFiles(true);
    try {
      const compressed = await Promise.all(files.map(compressImageFile));
      const totalBytes = compressed.reduce((sum, file) => sum + file.size, 0);

      if (totalBytes > 4 * 1024 * 1024) {
        setFileError(
          "As fotos somam mais de 4 MB mesmo depois da otimização. Remova alguma e tente novamente.",
        );
        input.value = "";
        return;
      }

      // Substitui os arquivos do input pelos WebP otimizados.
      const transfer = new DataTransfer();
      compressed.forEach((file) => transfer.items.add(file));
      input.files = transfer.files;

      setPreviews(
        compressed.map((file) => ({
          name: file.name,
          url: URL.createObjectURL(file),
        })),
      );
    } catch {
      setFileError("Não foi possível otimizar as fotos. Tente novamente.");
      input.value = "";
    } finally {
      setProcessingFiles(false);
    }
  }

  return (
    <form
      action={formAction}
      className="space-y-6"
      encType="multipart/form-data"
      onSubmit={(event) => {
        if (processingFiles) event.preventDefault();
      }}
    >
      {listing ? <input type="hidden" name="listingId" value={listing.id} /> : null}

      {state.error ? <Alert tone="error">{state.error}</Alert> : null}
      {state.success ? <Alert tone="success">{state.success}</Alert> : null}

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_340px]">
        <div className="space-y-5">
          <section className="surface p-5">
            <h2 className="font-display text-xl font-semibold">O item</h2>
            <p className="mb-4 text-xs text-muted">
              Seja específico: marca, modelo, medidas e marcas de uso ajudam a vender.
            </p>

            <div className="space-y-4">
              <div>
                <label htmlFor="title" className={labelClass}>
                  Título do anúncio
                </label>
                <input
                  id="title"
                  name="title"
                  required
                  minLength={8}
                  maxLength={120}
                  defaultValue={listing?.title}
                  placeholder="Ex.: Câmera analógica Olympus Trip 35 funcionando"
                  className={inputClass}
                />
              </div>

              <div>
                <label htmlFor="description" className={labelClass}>
                  Descrição
                </label>
                <textarea
                  id="description"
                  name="description"
                  required
                  minLength={30}
                  maxLength={4000}
                  rows={7}
                  defaultValue={listing?.description}
                  placeholder="Conte a história do item, o estado de conservação, o que acompanha e o motivo da venda."
                  className={inputClass}
                />
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label htmlFor="categoryId" className={labelClass}>
                    Categoria
                  </label>
                  <select
                    id="categoryId"
                    name="categoryId"
                    required
                    defaultValue={listing?.categoryId ?? ""}
                    className={inputClass}
                  >
                    <option value="" disabled>
                      Escolha uma
                    </option>
                    {categories.map((category) => (
                      <option key={category.id} value={category.id}>
                        {category.emoji} {category.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="condition" className={labelClass}>
                    Condição
                  </label>
                  <select
                    id="condition"
                    name="condition"
                    required
                    defaultValue={listing?.condition ?? "USED"}
                    className={inputClass}
                  >
                    <option value="NEW">Novo (lacrado/sem uso)</option>
                    <option value="LIKE_NEW">Seminovo (pouco uso)</option>
                    <option value="USED">Usado (com marcas)</option>
                  </select>
                </div>
              </div>
            </div>
          </section>

          <section className="surface p-5">
            <h2 className="font-display text-xl font-semibold">Preço e estoque</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <div>
                <label htmlFor="price" className={labelClass}>
                  Preço (R$)
                </label>
                <input
                  id="price"
                  name="price"
                  required
                  inputMode="decimal"
                  defaultValue={
                    listing
                      ? (listing.priceCents / 100).toFixed(2).replace(".", ",")
                      : ""
                  }
                  placeholder="129,90"
                  className={inputClass}
                />
                <p className="mt-1 text-[11px] text-muted">
                  A plataforma retém 8% (mín. R$ 1,49) em vendas protegidas.
                </p>
              </div>
              <div>
                <label htmlFor="quantity" className={labelClass}>
                  Quantidade disponível
                </label>
                <input
                  id="quantity"
                  name="quantity"
                  type="number"
                  min={1}
                  max={99}
                  required
                  defaultValue={listing?.quantity ?? 1}
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          <section className="surface p-5">
            <h2 className="font-display text-xl font-semibold">Localização</h2>
            <div className="mt-4 grid gap-4 sm:grid-cols-[1fr_110px_140px]">
              <div>
                <label htmlFor="city" className={labelClass}>
                  Cidade
                </label>
                <input
                  id="city"
                  name="city"
                  required
                  maxLength={80}
                  defaultValue={listing?.city}
                  placeholder="Campinas"
                  className={inputClass}
                />
              </div>
              <div>
                <label htmlFor="state" className={labelClass}>
                  UF
                </label>
                <select
                  id="state"
                  name="state"
                  required
                  defaultValue={listing?.state ?? ""}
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
              <div>
                <label htmlFor="cep" className={labelClass}>
                  CEP (opcional)
                </label>
                <input
                  id="cep"
                  name="cep"
                  inputMode="numeric"
                  defaultValue={listing?.cep ?? ""}
                  placeholder="13000-000"
                  className={inputClass}
                />
              </div>
            </div>
          </section>

          <section className="surface p-5">
            <h2 className="font-display text-xl font-semibold">Fotos</h2>
            <p className="mb-4 text-xs text-muted">
              Até 6 imagens, 8 MB cada. JPG, PNG, WebP ou GIF. Elas são otimizadas
              no seu navegador e convertidas para WebP antes do envio.
            </p>

            {fileError ? <Alert tone="error">{fileError}</Alert> : null}
            {processingFiles ? (
              <p className="mb-3 text-xs font-medium text-clay">
                Otimizando fotos… aguarde para publicar.
              </p>
            ) : null}


            {listing && listing.images.length > 0 ? (
              <div className="mb-5">
                <p className="label">Fotos atuais</p>
                <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
                  {listing.images.map((image) => (
                    <label
                      key={image.id}
                      className="group relative block aspect-square cursor-pointer overflow-hidden rounded-xl border border-line"
                    >
                      <Image
                        src={image.url}
                        alt={image.alt ?? listing.title}
                        fill
                        sizes="140px"
                        className="object-cover"
                      />
                      <input
                        type="checkbox"
                        name="keepImageIds"
                        value={image.id}
                        defaultChecked
                        className="peer sr-only"
                      />
                      <span className="absolute inset-x-1 bottom-1 rounded-md bg-paper/95 px-1.5 py-0.5 text-center text-[10px] font-semibold text-ink peer-checked:bg-moss peer-checked:text-white">
                        manter
                      </span>
                    </label>
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-muted">
                  Desmarque as fotos que deseja remover.
                </p>
              </div>
            ) : null}

            <label
              htmlFor="images"
              className="flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border border-dashed border-line-strong bg-sand/60 px-4 py-8 text-center transition hover:border-clay"
            >
              <ImagePlus className="size-6 text-clay" />
              <span className="text-sm font-semibold">
                {listing ? "Adicionar novas fotos" : "Enviar fotos"}
              </span>
              <span className="text-[11px] text-muted">A primeira foto é a capa</span>
              <input
                ref={inputRef}
                id="images"
                name="images"
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                multiple
                onChange={handleFiles}
                required={!listing}
                disabled={processingFiles}
                className="sr-only"
              />
            </label>

            {previews.length > 0 ? (
              <div className="mt-4 grid grid-cols-3 gap-2 sm:grid-cols-4">
                {previews.map((preview) => (
                  <div
                    key={preview.url}
                    className="relative aspect-square overflow-hidden rounded-xl border border-line"
                  >
                    {/* preview local antes do upload */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={preview.url}
                      alt={preview.name}
                      className="h-full w-full object-cover"
                    />
                  </div>
                ))}
              </div>
            ) : null}
          </section>
        </div>

        <aside className="space-y-5">
          <section className="surface p-5">
            <h2 className="font-display text-lg font-semibold">Como vender</h2>
            <div className="mt-3 space-y-3 text-sm text-muted">
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  name="acceptsShipping"
                  defaultChecked={listing?.acceptsShipping ?? true}
                  className="mt-0.5 size-4 accent-clay"
                />
                <span>Aceito enviar por transportadora</span>
              </label>
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  name="acceptsPickup"
                  defaultChecked={listing?.acceptsPickup ?? true}
                  className="mt-0.5 size-4 accent-clay"
                />
                <span>Aceito retirada em mãos</span>
              </label>
              <label className="flex items-start gap-2.5">
                <input
                  type="checkbox"
                  name="acceptsOffers"
                  defaultChecked={listing?.acceptsOffers ?? true}
                  className="mt-0.5 size-4 accent-clay"
                />
                <span>Aceito receber ofertas</span>
              </label>
            </div>
          </section>

          <section className="surface bg-moss p-5 text-white">
            <p className="text-xs font-bold uppercase tracking-[0.14em] text-white/60">
              Segurança
            </p>
            <p className="mt-2 text-sm leading-relaxed text-white/90">
              Prefira negociar pelo chat da plataforma. Nunca envie códigos de
              verificação ou antecipe pagamentos fora do GarimpoHub.
            </p>
          </section>

          <section className="surface p-5">
            <SubmitButton
              className="w-full rounded-full bg-clay px-5 py-3 text-sm font-semibold text-white transition hover:bg-clay-dark disabled:opacity-60"
              pendingText={listing ? "Salvando..." : "Publicando..."}
              disabled={processingFiles}
            >
              {listing ? "Salvar alterações" : "Publicar anúncio"}
            </SubmitButton>
            <p className="mt-2 text-center text-[11px] text-muted">
              {listing
                ? "As alterações ficam visíveis imediatamente."
                : "Você pode pausar ou remover o anúncio quando quiser."}
            </p>
          </section>
        </aside>
      </div>
    </form>
  );
}
