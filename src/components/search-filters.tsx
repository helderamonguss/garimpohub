import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import type { Category } from "@prisma/client";
import { BRAZILIAN_STATES } from "@/lib/utils";

export interface FilterValues {
  category?: string;
  condition?: string;
  min?: string;
  max?: string;
  state?: string;
  sort?: string;
}

export function SearchFilters({
  categories,
  values,
  resultCount,
}: {
  categories: Category[];
  values: FilterValues;
  resultCount: number;
}) {
  return (
    <form
      action="/"
      method="get"
      className="surface sticky top-24 space-y-4 p-4"
    >
      <div className="flex items-center justify-between">
        <p className="inline-flex items-center gap-1.5 text-sm font-semibold">
          <SlidersHorizontal className="size-4 text-clay" />
          Filtros
        </p>
        <span className="text-xs text-muted">{resultCount} itens</span>
      </div>

      <div>
        <label htmlFor="filter-category" className="label">
          Categoria
        </label>
        <select
          id="filter-category"
          name="category"
          defaultValue={values.category ?? ""}
          className="field"
        >
          <option value="">Todas</option>
          {categories.map((category) => (
            <option key={category.id} value={category.slug}>
              {category.emoji} {category.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-condition" className="label">
          Condição
        </label>
        <select
          id="filter-condition"
          name="condition"
          defaultValue={values.condition ?? ""}
          className="field"
        >
          <option value="">Qualquer</option>
          <option value="NEW">Novo</option>
          <option value="LIKE_NEW">Seminovo</option>
          <option value="USED">Usado</option>
        </select>
      </div>

      <div>
        <span className="label">Faixa de preço</span>
        <div className="flex items-center gap-2">
          <input
            type="text"
            name="min"
            inputMode="decimal"
            placeholder="mín."
            defaultValue={values.min ?? ""}
            aria-label="Preço mínimo"
            className="field"
          />
          <span className="text-xs text-muted">a</span>
          <input
            type="text"
            name="max"
            inputMode="decimal"
            placeholder="máx."
            defaultValue={values.max ?? ""}
            aria-label="Preço máximo"
            className="field"
          />
        </div>
      </div>

      <div>
        <label htmlFor="filter-state" className="label">
          Localização
        </label>
        <select
          id="filter-state"
          name="state"
          defaultValue={values.state ?? ""}
          className="field"
        >
          <option value="">Todo o Brasil</option>
          {BRAZILIAN_STATES.map((state) => (
            <option key={state.uf} value={state.uf}>
              {state.name} ({state.uf})
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor="filter-sort" className="label">
          Ordenar por
        </label>
        <select
          id="filter-sort"
          name="sort"
          defaultValue={values.sort ?? "recent"}
          className="field"
        >
          <option value="recent">Mais recentes</option>
          <option value="price_asc">Menor preço</option>
          <option value="price_desc">Maior preço</option>
        </select>
      </div>

      <div className="flex gap-2 pt-1">
        <button
          type="submit"
          className="inline-flex flex-1 items-center justify-center rounded-full bg-ink px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-black"
        >
          Aplicar
        </button>
        <Link
          href="/"
          className="inline-flex items-center justify-center rounded-full border border-line-strong px-4 py-2.5 text-sm font-medium hover:border-clay hover:text-clay"
        >
          Limpar
        </Link>
      </div>
    </form>
  );
}
