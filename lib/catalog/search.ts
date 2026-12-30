import { prisma } from "@/db";
import { offeringSetDigest } from "./offering-sets";
import type { UniversityOffering } from "@/lib/directory/model";
import { generatedSearchRows } from "./generated";
import {
  createSearchBuilder,
  listingForms,
  listingLevels,
  normalizeSearchText,
  type ListingForm,
  type ListingLevel,
  type SearchRow,
} from "./search-index";
import { catalogStorage, getCatalogPublication } from "./server";
import { readPublishedCatalog } from "./service";
import { directionGroupOf } from "./direction-groups";
import { locationKey, universityRegion } from "./locations";
import { CatalogError, type CatalogSnapshot } from "./types";

/**
 * Server-side search over programs and directory listings. The whole index
 * stays in the server process; a request receives one page of rows, the
 * totals and the filter options.
 */
export const SEARCH_PAGE_SIZE = 20;

export type SearchQuery = {
  year: string;
  q: string;
  level: ListingLevel | "";
  form: ListingForm | "";
  funding: "budget" | "paid" | "";
  city: string;
  region: string;
  view: "" | "universities";
  group: string;
  university: string;
  /** Only programs with reviewed admission conditions. */
  detailed: boolean;
  page: number;
};

type RawSearch = Record<string, string | string[] | undefined>;

function single(value: string | string[] | undefined, max = 120): string {
  const raw = Array.isArray(value) ? value[0] : value;
  return (raw ?? "").trim().slice(0, max);
}

function oneOf<T extends string>(value: string, allowed: readonly T[]): T | "" {
  return (allowed as readonly string[]).includes(value) ? (value as T) : "";
}

/** Old links used `track`; they keep opening the matching level. */
const trackLevels: Record<string, ListingLevel> = {
  master: "master",
  aspirantura: "postgraduate",
  doctorate: "postgraduate",
  college: "college",
};

export function parseSearchQuery(search: RawSearch): SearchQuery {
  const page = Number.parseInt(single(search.page, 6), 10);
  const group = single(search.group, 2);
  return {
    year:
      typeof search.year === "string" && /^20\d{2}$/.test(search.year)
        ? search.year
        : "",
    q: single(search.q),
    level:
      oneOf(
        single(search.level),
        listingLevels.map((item) => item.key),
      ) ||
      (trackLevels[single(search.track)] ?? ""),
    form: oneOf(
      single(search.form),
      listingForms.map((item) => item.key),
    ),
    funding: oneOf(single(search.funding), ["budget", "paid"] as const),
    city: single(search.city),
    region: single(search.region),
    view: single(search.view) === "universities" ? "universities" : "",
    group: /^\d{2}$/.test(group) ? group : "",
    university: single(search.university),
    detailed: single(search.detailed) === "1",
    page: Number.isFinite(page) && page > 0 ? Math.min(page, 5000) : 1,
  };
}

/** Query string of a search; empty values and the first page are omitted. */
export function searchHref(
  query: SearchQuery,
  overrides: Partial<SearchQuery> = {},
  path = "/programs",
): string {
  const next = { ...query, ...overrides };
  const params = new URLSearchParams();
  if (next.q) params.set("q", next.q);
  if (next.year) params.set("year", next.year);
  if (next.level) params.set("level", next.level);
  if (next.form) params.set("form", next.form);
  if (next.funding) params.set("funding", next.funding);
  if (next.city) params.set("city", next.city);
  if (next.region) params.set("region", next.region);
  if (next.view) params.set("view", next.view);
  if (next.group) params.set("group", next.group);
  if (next.university) params.set("university", next.university);
  if (next.detailed) params.set("detailed", "1");
  if (next.page > 1) params.set("page", String(next.page));
  const text = params.toString();
  return text ? `${path}?${text}` : path;
}

export type IndexedRow = SearchRow & {
  href: string;
  /** Normalised text the query is matched against. */
  text: string;
  city: string;
  region: string;
  universityName: string;
  group: string;
  titleText: string;
};

type SearchIndex = {
  rows: IndexedRow[];
  cities: Array<[city: string, count: number]>;
  regions: Array<[region: string, count: number]>;
  universities: Map<string, { name: string; shortName: string; city: string }>;
};

export function prepare(
  rows: SearchRow[],
  catalog: Pick<CatalogSnapshot, "universities" | "programs">,
): SearchIndex {
  const universities = new Map(
    catalog.universities.map((row) => [
      row.slug,
      {
        name: row.name,
        shortName: row.shortName,
        city: row.city,
        region: universityRegion(row),
      },
    ]),
  );
  const cityCounts = new Map<string, number>();
  const regionCounts = new Map<string, number>();
  const indexed: IndexedRow[] = [];
  const schoolText = new Map<string, string>();
  const titles = new Map<string, string>();
  const campusById = new Map(
    catalog.programs.map((p) => ["p:" + p.slug, p.campus]),
  );
  const regions = new Map<string, string>();
  for (const school of universities.values()) {
    if (!school.region) continue;
    const known = regions.get(school.city);
    regions.set(
      school.city,
      known === undefined || known === school.region ? school.region : "",
    );
  }
  for (const row of rows) {
    const head = universities.get(row.universitySlug);
    if (!head) continue;
    const campus = row.kind === "program" ? campusById.get(row.id) : null;
    const university =
      campus && campus !== head.city
        ? { ...head, city: campus, region: regions.get(campus) ?? "" }
        : head;
    const key =
      university === head
        ? row.universitySlug
        : row.universitySlug + "|" + campus;
    let suffix = schoolText.get(key);
    if (suffix === undefined) {
      suffix = normalizeSearchText(
        `${university.shortName} ${university.name} ${university.city} ${university.region}`,
      );
      schoolText.set(key, suffix);
    }
    cityCounts.set(university.city, (cityCounts.get(university.city) ?? 0) + 1);
    if (university.region)
      regionCounts.set(
        university.region,
        (regionCounts.get(university.region) ?? 0) + 1,
      );
    let titleText = titles.get(row.title);
    if (titleText === undefined) {
      titleText = normalizeSearchText(row.title);
      titles.set(row.title, titleText);
    }
    indexed.push({
      ...row,
      href:
        row.kind === "program"
          ? `/programs/${row.id.slice(2)}`
          : row.section === "programs"
            ? `/universities/${row.universitySlug}#programs`
            : `/universities/${row.universitySlug}?code=${encodeURIComponent(row.code)}#directions`,
      text: (
        normalizeSearchText(`${row.code} ${row.title} ${row.profile ?? ""}`) +
        " " +
        suffix
      ).trim(),
      city: university.city,
      region: university.region,
      universityName: university.shortName,
      group: directionGroupOf(row.code) ?? "",
      titleText,
    });
  }
  // Default order: records with published conditions first, then by title.
  const weight = (row: IndexedRow) =>
    (row.kind === "program" ? 0 : 2) + (row.budget || row.paid ? 0 : 1);
  const compare = new Intl.Collator("ru").compare;
  // Sort distinct titles once. Collation can consider non-identical strings
  // equal, in which case the university still has to break the tie.
  const titleOrder = new Map<string, number>();
  let rank = 0;
  let previous: string | undefined;
  for (const title of [...new Set(titles.values())].sort(compare)) {
    if (previous !== undefined && compare(previous, title)) rank++;
    titleOrder.set(title, rank);
    previous = title;
  }
  indexed.sort(
    (a, b) =>
      weight(a) - weight(b) ||
      titleOrder.get(a.titleText)! - titleOrder.get(b.titleText)! ||
      compare(a.universityName, b.universityName),
  );
  return {
    rows: indexed,
    universities,
    cities: [...cityCounts].sort((a, b) => a[0].localeCompare(b[0], "ru")),
    regions: [...regionCounts].sort((a, b) => a[0].localeCompare(b[0], "ru")),
  };
}

const prepared = new WeakMap<SearchRow[], SearchIndex>();
// A restored publication can reuse an ID. Share a build only for the exact
// validated snapshot, and let superseded snapshots and indexes be collected.
const databaseIndexes = new WeakMap<CatalogSnapshot, Promise<SearchIndex>>();

function* offeringBatches(catalog: CatalogSnapshot) {
  let batch: { universitySlug: string; digest: string; count: number }[] = [];
  let size = 0;
  for (const { universitySlug, offeringSet } of catalog.directoryDetails) {
    if (!offeringSet) continue;
    if (size && size + offeringSet.count > 10_000) {
      yield batch;
      batch = [];
      size = 0;
    }
    batch.push({ universitySlug, ...offeringSet });
    size += offeringSet.count;
  }
  if (batch.length) yield batch;
}

async function databaseIndex(
  catalog: CatalogSnapshot,
  client = prisma,
): Promise<SearchIndex> {
  const cached = databaseIndexes.get(catalog);
  if (cached) return cached;
  const building = (async () => {
    const builder = createSearchBuilder(catalog);
    // Keep only one batch of JSON strings live. Do not expose partial rows
    // if a later set fails its count or canonical digest check.
    for (const batch of offeringBatches(catalog)) {
      const digests = batch.map(({ digest }) => digest);
      const stored = await client.$queryRaw<
        { setDigest: string; data: string }[]
      >`
          SELECT "setDigest", json_agg(data ORDER BY position)::text AS data
          FROM "CatalogOffering" WHERE "setDigest" = ANY(${digests}::text[])
          GROUP BY "setDigest"`;
      const byDigest = new Map(stored.map((row) => [row.setDigest, row.data]));
      for (const { digest, count, universitySlug } of batch) {
        const data = byDigest.get(digest);
        const offerings: UniversityOffering[] | null = data
          ? JSON.parse(data)
          : null;
        if (
          !Array.isArray(offerings) ||
          offerings.length !== count ||
          offeringSetDigest(offerings) !== digest
        )
          throw new CatalogError("Нарушена целостность перечня вуза", 503);
        builder.append({ universitySlug, offerings });
      }
    }
    return prepare(builder.rows, catalog);
  })();
  databaseIndexes.set(catalog, building);
  building.catch(() => {
    if (databaseIndexes.get(catalog) === building)
      databaseIndexes.delete(catalog);
  });
  return building;
}

export async function searchIndex(
  source?: Awaited<ReturnType<typeof getCatalogPublication>>,
): Promise<SearchIndex> {
  const publication = source ?? (await getCatalogPublication());
  if (catalogStorage() === "snapshot") {
    const rows = generatedSearchRows();
    let index = prepared.get(rows);
    if (!index) {
      index = prepare(rows, publication.snapshot);
      prepared.set(rows, index);
    }
    return index;
  }
  return databaseIndex(publication.snapshot);
}

/** Prime only the committed head. Simultaneous readers share the same build.
 * A failed attempt is evicted by databaseIndex and can be retried. */
export async function warmPublishedSearch(revisionId: string, client = prisma) {
  const head = await readPublishedCatalog(client);
  if (head.revisionId !== revisionId) return false;
  await databaseIndex(head.snapshot, client);
  return true;
}

export type SearchResult = {
  query: SearchQuery;
  rows: IndexedRow[];
  matched: number;
  total: number;
  pages: number;
  /** Matches per level with every other filter applied. */
  levels: Array<{ key: ListingLevel; label: string; count: number }>;
  funding: { budget: number; paid: number };
  detailed: number;
  cities: Array<[city: string, count: number]>;
  regions: Array<[region: string, count: number]>;
  /** Total matching programs per university, before pagination. */
  universityCounts: Map<string, number>;
  groups: Array<[group: string, count: number]>;
  university: { slug: string; name: string } | null;
};

export async function searchCatalog(query: SearchQuery): Promise<SearchResult> {
  const index = await searchIndex();
  return filterSearchIndex(index, query);
}

/** A campaign is a set of admission rules, not the date of a listing. */
export function campaignRow(row: IndexedRow, year: string): IndexedRow | null {
  if (!year) return row;
  if (row.kind !== "program") return null;
  if (String(row.sourceYear) === year) return row;
  const intake = row.nextIntake;
  if (!intake || String(intake.year) !== year || intake.places === 0)
    return null;
  const details =
    intake.places === undefined
      ? {}
      : { places: { year: intake.year, value: intake.places } };
  return {
    ...row,
    profile: null,
    duration: null,
    sourceYear: intake.year,
    sourceUrl: intake.sourceUrl,
    checkedAt: intake.checkedAt,
    href: row.href + "#next-intake",
    verified: undefined,
    budget: intake.funding === "budget" ? details : null,
    paid: intake.funding === "paid" ? details : null,
  };
}

export function filterSearchIndex(
  index: SearchIndex,
  query: SearchQuery,
): SearchResult {
  const city =
    index.cities.find(
      ([name]) => locationKey(name) === locationKey(query.city),
    )?.[0] ?? query.city;
  const region =
    index.regions.find(
      ([name]) => locationKey(name) === locationKey(query.region),
    )?.[0] ?? query.region;
  const terms = normalizeSearchText(query.q).split(" ").filter(Boolean);
  const levelCounts = new Map<ListingLevel, number>();
  const groupCounts = new Map<string, number>();
  const cityCounts = new Map<string, number>();
  const regionCounts = new Map<string, number>();
  let budget = 0;
  let paid = 0;
  let detailed = 0;
  const leading: IndexedRow[] = [];
  const rest: IndexedRow[] = [];
  const phrase = terms.join(" ");
  // A full doctoral code such as 1.3.1 must not match 1.3.10. The optional
  // final full stop is editorial punctuation. Preserve partial searches (09.03.0).
  const exactCode = /^(?:\d\.\d{1,2}\.\d{1,2}|\d{2}\.\d{2}\.\d{2})\.?$/.test(
    phrase,
  )
    ? phrase.replace(/\.$/, "")
    : "";

  for (const original of index.rows) {
    const row = campaignRow(original, query.year);
    if (!row) continue;
    if (query.university && row.universitySlug !== query.university) continue;
    if (query.form && !row.forms.includes(query.form)) continue;
    if (
      exactCode
        ? !row.code
            .split(/[\s,;/]+/)
            .some((code) => code.replace(/\.$/, "") === exactCode)
        : terms.length && !terms.every((term) => row.text.includes(term))
    )
      continue;
    const inCity =
      (!city || row.city === city) && (!region || row.region === region);
    const inGroup = !query.group || row.group === query.group;
    const inLevel = !query.level || row.level === query.level;
    const inFunding =
      !query.funding ||
      (query.funding === "budget" ? Boolean(row.budget) : Boolean(row.paid));
    const inDetailed = !query.detailed || row.kind === "program";
    // Each facet counts rows matching every other filter.
    if (inCity && inGroup && inFunding && inDetailed)
      levelCounts.set(row.level, (levelCounts.get(row.level) ?? 0) + 1);
    if (inLevel && inGroup && inFunding && inDetailed) {
      cityCounts.set(row.city, (cityCounts.get(row.city) ?? 0) + 1);
      if (row.region)
        regionCounts.set(row.region, (regionCounts.get(row.region) ?? 0) + 1);
    }
    if (inLevel && inCity && inFunding && inDetailed && row.group)
      groupCounts.set(row.group, (groupCounts.get(row.group) ?? 0) + 1);
    if (inLevel && inCity && inGroup && inDetailed) {
      if (row.budget) budget += 1;
      if (row.paid) paid += 1;
    }
    if (inLevel && inCity && inGroup && inFunding && row.kind === "program")
      detailed += 1;
    if (!(inCity && inGroup && inLevel && inFunding && inDetailed)) continue;
    if (phrase && (row.titleText.startsWith(phrase) || row.code === phrase))
      leading.push(row);
    else rest.push(row);
  }

  const universityCounts = new Map<string, number>();
  const programs = leading.concat(rest);
  const matchedRows =
    query.view === "universities"
      ? programs.filter(({ universitySlug }) => {
          const count = universityCounts.get(universitySlug) ?? 0;
          universityCounts.set(universitySlug, count + 1);
          return count === 0;
        })
      : programs;
  const pages = Math.max(1, Math.ceil(matchedRows.length / SEARCH_PAGE_SIZE));
  const page = Math.min(query.page, pages);
  const university = query.university
    ? index.universities.get(query.university)
    : undefined;
  return {
    query: { ...query, page },
    rows: matchedRows.slice(
      (page - 1) * SEARCH_PAGE_SIZE,
      page * SEARCH_PAGE_SIZE,
    ),
    matched: matchedRows.length,
    total: index.rows.length,
    pages,
    levels: listingLevels.map((level) => ({
      ...level,
      count: levelCounts.get(level.key) ?? 0,
    })),
    funding: { budget, paid },
    detailed,
    cities: [...cityCounts].sort((a, b) => a[0].localeCompare(b[0], "ru")),
    regions: [...regionCounts].sort((a, b) => a[0].localeCompare(b[0], "ru")),
    universityCounts,
    groups: [...groupCounts].sort((a, b) => a[0].localeCompare(b[0])),
    university: university
      ? { slug: query.university, name: university.shortName }
      : null,
  };
}

/** The home page needs published scores. Budget search also includes places alone. */
export function summarizeSearchRows(rows: readonly IndexedRow[]) {
  const counts = new Map<ListingLevel, number>();
  const examples: IndexedRow[] = [];
  for (const row of rows) {
    counts.set(row.level, (counts.get(row.level) ?? 0) + 1);
    if (
      examples.length < 3 &&
      row.level === "bachelor" &&
      row.budget?.score &&
      row.sourceUrl
    )
      examples.push(row);
  }
  return {
    total: rows.length,
    examples,
    levels: listingLevels.map((level) => ({
      ...level,
      count: counts.get(level.key) ?? 0,
    })),
  };
}

export async function searchTotals() {
  return summarizeSearchRows((await searchIndex()).rows);
}
