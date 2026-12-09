/** Formatting shared by every page: numbers, plurals, source names, dates. */
const number = new Intl.NumberFormat("ru-RU");

export function formatNumber(value: number): string {
  return number.format(value);
}

export function formatRange(min: number, max: number): string {
  return min === max
    ? formatNumber(min)
    : `${formatNumber(min)}–${formatNumber(max)}`;
}

export function formatRoubles(value: number): string {
  return `${formatNumber(value)} ₽`;
}

/** Russian plural: plural(5, ["вуз", "вуза", "вузов"]) → «вузов». */
export function plural(
  count: number,
  forms: readonly [one: string, few: string, many: string],
): string {
  const tens = Math.abs(count) % 100;
  const ones = tens % 10;
  if (tens > 10 && tens < 20) return forms[2];
  if (ones === 1) return forms[0];
  if (ones >= 2 && ones <= 4) return forms[1];
  return forms[2];
}

/** «59 034 программы и направления», «5 программ и направлений». */
export function countedPrograms(count: number): string {
  return `${formatNumber(count)} ${plural(count, ["программа", "программы", "программ"])} и ${plural(count, ["направление", "направления", "направлений"])}`;
}

export function counted(
  count: number,
  forms: readonly [one: string, few: string, many: string],
): string {
  return `${formatNumber(count)} ${plural(count, forms)}`;
}

/** Host of a source address without «www.», or null for a malformed address. */
export function sourceHost(url: string | null | undefined): string | null {
  if (!url) return null;
  try {
    const { protocol, hostname } = new URL(url);
    if (protocol !== "http:" && protocol !== "https:") return null;
    return hostname.replace(/^www\./, "");
  } catch {
    return null;
  }
}

export function formatDate(value: string | null | undefined): string | null {
  if (!value) return null;
  const time = Date.parse(value);
  if (!Number.isFinite(time)) return null;
  return new Date(time).toLocaleDateString("ru-RU", {
    timeZone: "Europe/Moscow",
  });
}
