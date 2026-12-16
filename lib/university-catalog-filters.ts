import type { University } from "./data";
import type { directoryEvidenceSummary } from "@/lib/directory/model";
import { locationKey, universityRegion } from "./catalog/locations";

/** Values of one university used by the list: search, filters and the row. */
export type UniversityCatalogEntry = Pick<
  University,
  | "id"
  | "slug"
  | "name"
  | "city"
  | "address"
  | "color"
  | "logoUrl"
  | "logoBackground"
  | "description"
  | "militaryCenter"
> & {
  /** Null when the listed address no longer belongs to the university (lib/website-health.ts). */
  website: string | null;
  // A name equal to `name` is omitted.
  shortName?: string;
  directory?: Pick<
    NonNullable<University["directory"]>,
    "kind" | "ownership" | "region"
  > & { legalName?: string };
  catalogProgramCount: number;
  offeringCount: number;
  facultyCount: number;
  campaignCount: number;
  /** Published admission results: scores, places and prices. */
  factCount: number;
  evidence: ReturnType<typeof directoryEvidenceSummary>;
};

export const UNIVERSITY_PAGE_SIZE = 24;

const contents = [
  "programs",
  "results",
  "listings",
  "faculties",
  "contacts",
] as const;
export type UniversityContent = (typeof contents)[number];

export type UniversityQuery = {
  q: string;
  city: string;
  region: string;
  ownership: "state" | "private" | "";
  has: UniversityContent | "";
  sort: "name" | "";
  page: number;
};

type RawSearch = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined, max = 120): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? "").trim().slice(0, max);
}

export function parseUniversityQuery(search: RawSearch): UniversityQuery {
  const ownership = single(search.ownership);
  const has = single(search.has);
  const page = Number.parseInt(single(search.page, 6), 10);
  return {
    q: single(search.q),
    city: single(search.city),
    region: single(search.region),
    ownership:
      ownership === "state" || ownership === "private" ? ownership : "",
    has: (contents as readonly string[]).includes(has)
      ? (has as UniversityContent)
      : "",
    sort: single(search.sort) === "name" ? "name" : "",
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 1000) : 1,
  };
}

export function universityHref(
  query: UniversityQuery,
  overrides: Partial<UniversityQuery> = {},
): string {
  const next = { ...query, ...overrides };
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.city) params.set("city", next.city);
  if (next.region) params.set("region", next.region);
  if (next.ownership) params.set("ownership", next.ownership);
  if (next.has) params.set("has", next.has);
  if (next.sort) params.set("sort", next.sort);
  if (next.page > 1) params.set("page", String(next.page));
  const text = params.toString();
  return text ? `/universities?${text}` : "/universities";
}

function holds(entry: UniversityCatalogEntry, content: UniversityContent) {
  switch (content) {
    case "programs":
      return entry.catalogProgramCount > 0 || entry.campaignCount > 0;
    case "results":
      return entry.factCount > 0;
    case "listings":
      return entry.offeringCount > 0;
    case "faculties":
      return entry.facultyCount > 0;
    case "contacts":
      return entry.evidence.hasContacts;
  }
}

/** How much a card can tell: richer cards open the default order. */
function richness(entry: UniversityCatalogEntry): number {
  return (
    Math.min(entry.catalogProgramCount, 200) * 50 +
    (entry.factCount > 0 ? 3000 : 0) +
    (entry.campaignCount > 0 ? 1000 : 0) +
    Math.min(entry.offeringCount, 1000) +
    entry.evidence.fieldCount
  );
}

export type UniversitySearchResult = {
  query: UniversityQuery;
  rows: UniversityCatalogEntry[];
  matched: number;
  total: number;
  pages: number;
  /** Cities of the entries matching every other filter. */
  cities: Array<[city: string, count: number]>;
  regions: Array<[region: string, count: number]>;
  has: Record<UniversityContent, number>;
};

/** Server-side filtering and pagination of the university list. */
export function searchUniversities(
  entries: UniversityCatalogEntry[],
  query: UniversityQuery,
): UniversitySearchResult {
  const terms = locationKey(query.q).split(/\s+/).filter(Boolean);
  const cities = new Map<string, number>();
  const regions = new Map<string, number>();
  const region = locationKey(query.region);
  const city = locationKey(query.city);
  const has = Object.fromEntries(contents.map((key) => [key, 0])) as Record<
    UniversityContent,
    number
  >;
  const matched: UniversityCatalogEntry[] = [];
  for (const entry of entries) {
    if (query.ownership && entry.directory?.ownership !== query.ownership)
      continue;
    const entryRegion = universityRegion(entry);
    if (terms.length) {
      const text = locationKey(
        `${entry.name} ${entry.shortName ?? ""} ${entry.directory?.legalName ?? ""} ${entry.city} ${entry.address} ${entryRegion}`,
      );
      if (!terms.every((term) => text.includes(term))) continue;
    }
    const inCity =
      (!city || locationKey(entry.city) === city) &&
      (!region || locationKey(entryRegion) === region);
    const inContent = !query.has || holds(entry, query.has);
    if (inContent) cities.set(entry.city, (cities.get(entry.city) ?? 0) + 1);
    if (inContent && entryRegion)
      regions.set(entryRegion, (regions.get(entryRegion) ?? 0) + 1);
    if (inCity)
      for (const key of contents) if (holds(entry, key)) has[key] += 1;
    if (inCity && inContent) matched.push(entry);
  }
  if (query.sort === "name")
    matched.sort((a, b) => a.name.localeCompare(b.name, "ru"));
  else
    matched.sort(
      (a, b) => richness(b) - richness(a) || a.name.localeCompare(b.name, "ru"),
    );
  const pages = Math.max(1, Math.ceil(matched.length / UNIVERSITY_PAGE_SIZE));
  const page = Math.min(query.page, pages);
  return {
    query: { ...query, page },
    rows: matched.slice(
      (page - 1) * UNIVERSITY_PAGE_SIZE,
      page * UNIVERSITY_PAGE_SIZE,
    ),
    matched: matched.length,
    total: entries.length,
    pages,
    cities: [...cities].sort((a, b) => a[0].localeCompare(b[0], "ru")),
    regions: [...regions].sort((a, b) => a[0].localeCompare(b[0], "ru")),
    has,
  };
}
