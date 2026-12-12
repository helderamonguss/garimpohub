const brl = new Intl.NumberFormat("pt-BR", {
  style: "currency",
  currency: "BRL",
});

export function formatBRL(cents: number): string {
  return brl.format(cents / 100);
}

/**
 * Aceita "1.234,56", "1234,56", "1234.56" e "1234".
 * Retorna null para entradas inválidas. Valores são limitados a R$ 100.000,00.
 */
export function parseBRLToCents(raw: string): number | null {
  let value = raw.replace(/\s/g, "").replace(/R\$/gi, "");
  if (!value) return null;

  if (value.includes(",")) {
    if (!/^\d{1,3}(\.\d{3})*(,\d{1,2})?$|^\d+(,\d{1,2})?$/.test(value)) {
      return null;
    }
    value = value.replace(/\./g, "").replace(",", ".");
  } else if (/^\d+\.\d{2}$/.test(value)) {
    // "1234.56" — ponto como separador decimal.
  } else if (/^\d{1,3}(\.\d{3})+$/.test(value)) {
    value = value.replace(/\./g, "");
  } else if (!/^\d+(\.\d+)?$/.test(value)) {
    return null;
  }

  const number = Number(value);
  if (!Number.isFinite(number) || number <= 0) return null;

  const cents = Math.round(number * 100);
  if (cents > 10_000_000) return null; // R$ 100.000,00
  return cents;
}

export function formatDate(date: Date | string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(new Date(date));
}

export function formatDateTime(date: Date | string): string {
  return new Intl.DateTimeFormat("pt-BR", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(date));
}

/** Contraparte de `timeAgo` para prazos futuros (ofertas, reservas). */
export function timeUntil(date: Date | string): string {
  const diff = new Date(date).getTime() - Date.now();
  if (diff <= 0) return "expirado";

  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "em instantes";
  if (minutes < 60) return `em ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `em ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `em ${days} d`;
  return `em ${formatDate(date)}`;
}

export function timeAgo(date: Date | string): string {
  const diff = Date.now() - new Date(date).getTime();
  const minutes = Math.floor(diff / 60_000);
  if (minutes < 1) return "agora";
  if (minutes < 60) return `há ${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `há ${hours} h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `há ${days} d`;
  return formatDate(date);
}
