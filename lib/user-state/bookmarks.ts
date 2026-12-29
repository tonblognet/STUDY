import { z } from "zod";

const filters = new Set([
  "q",
  "city",
  "region",
  "ownership",
  "grade",
  "year",
  "sort",
  "has",
  "page",
  "level",
  "form",
  "funding",
  "group",
  "university",
  "detailed",
  "view",
]);

/** Only the canonical URLs produced by the three catalogs can be reopened. */
export function isCatalogSearch(href: string) {
  if (!/^\/(programs|universities|colleges)\?/.test(href) || href.length > 3000)
    return false;
  const query = href.slice(href.indexOf("?") + 1);
  const params = new URLSearchParams(query);
  if (!query || params.toString() !== query) return false;
  for (const [key, value] of params) {
    if (
      !filters.has(key) ||
      (key === "grade" &&
        (!href.startsWith("/colleges?") || !["9", "11"].includes(value))) ||
      (key === "year" &&
        (!/^\/(programs|colleges)\?/.test(href) || !/^20\d\d$/.test(value))) ||
      !value.trim() ||
      value.length > 160 ||
      params.getAll(key).length !== 1
    )
      return false;
  }
  return true;
}

const title = z.string().trim().min(1).max(400);
const directionCode = /^\d{1,2}\.\d{1,2}\.\d{1,2}\.?$/;
export function directionCodes(value: string) {
  // Keep the university's spelling in the label while identifying both
  // variants (1.3.1. and 1.3.1) as the same direction.
  const codes = new Map<string, string>();
  for (const code of value.split(/[\s,;/]+/)) {
    const key = code.replace(/\.$/, "");
    if (directionCode.test(code) && !codes.has(key)) codes.set(key, code);
  }
  return [...codes.values()];
}

export const bookmarkSchema = z.discriminatedUnion("kind", [
  z.object({
    kind: z.literal("university"),
    slug: z
      .string()
      .max(120)
      .regex(/^[a-z0-9_-]+$/i),
    title,
  }),
  z.object({
    kind: z.literal("direction"),
    code: z.string().regex(directionCode),
    title,
  }),
  z.object({
    kind: z.literal("search"),
    href: z.string().refine(isCatalogSearch),
  }),
]);
export type Bookmark = z.infer<typeof bookmarkSchema>;

export function bookmarkHref(item: Bookmark) {
  switch (item.kind) {
    case "university":
      return `/universities/${item.slug}`;
    case "direction":
      return `/programs?q=${item.code.replace(/\.$/, "")}&view=universities`;
    case "search":
      return item.href;
  }
}

export function bookmarkKey(item: Bookmark) {
  return `${item.kind}:${bookmarkHref(item)}`;
}

export const maxBookmarks = 100;
// Leave space for scores, program favorites and comparisons in the 64 KB snapshot.
const bytes = (items: Bookmark[]) =>
  new TextEncoder().encode(JSON.stringify(items)).length;
export function fitsBookmarks(items: Bookmark[]) {
  return items.length <= maxBookmarks && bytes(items) <= 24_000;
}

/** Retain the server entries first when a guest imports a larger collection. */
export function mergeBookmarks(items: Bookmark[]) {
  const saved = new Map<string, Bookmark>();
  for (const item of items) {
    const key = bookmarkKey(item);
    if (!saved.has(key)) saved.set(key, item);
  }
  const result = [...saved.values()].slice(0, maxBookmarks);
  while (!fitsBookmarks(result)) result.pop();
  return result.length ? { bookmarks: result } : {};
}

const captions = new Map(
  Object.entries({
    bachelor: "Бакалавриат",
    specialist: "Специалитет",
    basic: "Базовое высшее образование",
    master: "Магистратура",
    postgraduate: "Аспирантура",
    residency: "Ординатура",
    college: "СПО в вузах",
    other: "Другое",
    full: "Очная",
    part: "Очно-заочная",
    distance: "Заочная",
    online: "Онлайн",
    budget: "Бюджет",
    paid: "Платное",
    state: "Государственные",
    public: "Государственные",
    private: "Частные",
    results: "Баллы и цены",
    listings: "С перечнем направлений",
    faculties: "С факультетами",
    contacts: "С контактами",
    programs: "С программами",
    name: "По названию",
    universities: "Вузы по направлению",
  }),
);

export function searchTitle(href: string) {
  const [path, query] = href.split("?");
  const parts = [
    path === "/programs"
      ? "Программы"
      : path === "/colleges"
        ? "Колледжи"
        : "Вузы",
  ];
  for (const [key, value] of new URLSearchParams(query)) {
    switch (key) {
      case "q":
        parts.push(`«${value}»`);
        break;
      case "city":
      case "region":
        parts.push(value);
        break;
      case "university":
        parts.push(value.toUpperCase());
        break;
      case "detailed":
        parts.push("С условиями приёма");
        break;
      case "grade":
        parts.push(`После ${value} класса`);
        break;
      case "group":
        parts.push(`Группа ${value}`);
        break;
      case "page":
        parts.push(`Стр. ${value}`);
        break;
      default:
        parts.push(captions.get(value) ?? value);
    }
  }
  return parts.join(" · ");
}
