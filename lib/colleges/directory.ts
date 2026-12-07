import { readFileSync } from "node:fs";
import { join } from "node:path";

export type Ownership = "public" | "private";

export interface CollegeEntry {
  slug: string;
  name: string;
  legalName: string;
  kind: "college" | "branch";
  city: string | null;
  region: string;
  address: string | null;
  website: string | null;
  ownership: Ownership;
  founder: string | null;
  studentsAsPublished: number | null;
  directory: {
    monitoringId: string;
    sourceUrl: string;
    sourceYear: number;
    checkedAt: string;
    sourceSha256: string;
  };
}

const snapshot = JSON.parse(
  readFileSync(
    join(process.cwd(), "data-sources/colleges/directory-2025.json"),
    "utf8",
  ),
) as { colleges: CollegeEntry[] };

interface BranchLink {
  branchSlug: string;
  headMonitoringId: string;
}

const { links } = JSON.parse(
  readFileSync(
    join(process.cwd(), "data-sources/colleges/branch-heads-2025.json"),
    "utf8",
  ),
) as { links: BranchLink[] };

export const ownershipLabels: Record<Ownership, string> = {
  public: "Государственная или муниципальная",
  private: "Частная",
};

export const historicalNotice =
  "Мониторинг СПО за 2025 год — историческая справка. Текущий приём по этим данным не подтверждён.";

export function normalize(value: string) {
  return value
    .toLocaleLowerCase("ru")
    .replaceAll("ё", "е")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

export function safeWebsite(value: string | null): string | null {
  if (!value) return null;
  try {
    const url = new URL(value);
    return ["https:", "http:"].includes(url.protocol) &&
      !url.username &&
      !url.password
      ? url.href
      : null;
  } catch {
    return null;
  }
}

export function resolveBranches(
  entries: readonly CollegeEntry[],
  links: readonly BranchLink[],
) {
  const heads = new Map(
    entries
      .filter((entry) => entry.kind === "college")
      .map((entry) => [entry.directory.monitoringId, entry]),
  );
  const linked = new Map(
    links.map((link) => [link.branchSlug, link.headMonitoringId]),
  );
  const branchesByHead = new Map<string, CollegeEntry[]>();
  const outsideCatalog: CollegeEntry[] = [];
  const unresolved: CollegeEntry[] = [];

  for (const branch of entries.filter((entry) => entry.kind === "branch")) {
    const id = linked.get(branch.slug);
    if (!id) {
      unresolved.push(branch);
      continue;
    }
    const head = heads.get(id);
    if (!head) {
      outsideCatalog.push(branch);
      continue;
    }
    const siblings = branchesByHead.get(head.slug) ?? [];
    siblings.push(branch);
    branchesByHead.set(head.slug, siblings);
  }
  return { branchesByHead, outsideCatalog, unresolved };
}

const compare = new Intl.Collator("ru", { numeric: true }).compare;
export const collegeEntries = snapshot.colleges
  .filter((entry) => entry.kind === "college")
  .sort((a, b) => compare(a.name, b.name) || compare(a.slug, b.slug));
export const collegeDirectoryEntries = snapshot.colleges;
export const { branchesByHead, outsideCatalog, unresolved } = resolveBranches(
  collegeDirectoryEntries,
  links,
);
const bySlug = new Map(collegeEntries.map((entry) => [entry.slug, entry]));

export function getCollege(slug: string) {
  return bySlug.get(slug);
}

const indexed = collegeEntries.map((entry) => ({
  entry,
  text: normalize(
    [entry.name, entry.legalName, entry.city, entry.region, entry.address].join(
      " ",
    ),
  ),
}));
export const collegeRegions = [
  ...new Set(collegeEntries.map((entry) => entry.region)),
].sort(compare);

export function collegeCities(region: string) {
  return [
    ...new Set(
      collegeEntries
        .filter((entry) => !region || entry.region === region)
        .flatMap((entry) => (entry.city ? [entry.city] : [])),
    ),
  ].sort(compare);
}

export function searchColleges(
  params: Record<string, string | string[] | undefined>,
) {
  const query =
    typeof params.q === "string" ? params.q.trim().slice(0, 160) : "";
  const region =
    typeof params.region === "string" && collegeRegions.includes(params.region)
      ? params.region
      : "";
  const cities = collegeCities(region);
  const city =
    typeof params.city === "string" && cities.includes(params.city)
      ? params.city
      : "";
  const ownership =
    params.ownership === "public" || params.ownership === "private"
      ? params.ownership
      : "";
  const tokens = normalize(query).split(" ").filter(Boolean);
  const matches = indexed.filter(
    ({ entry, text }) =>
      (!region || entry.region === region) &&
      (!city || entry.city === city) &&
      (!ownership || entry.ownership === ownership) &&
      tokens.every((token) => text.includes(token)),
  );
  const size = 24;
  const pages = Math.max(1, Math.ceil(matches.length / size));
  const parsedPage =
    typeof params.page === "string" && /^[1-9]\d*$/.test(params.page)
      ? Number(params.page)
      : 1;
  const page = Math.min(parsedPage, pages);
  return {
    query,
    region,
    city,
    cities,
    ownership,
    page,
    pages,
    total: matches.length,
    entries: matches
      .slice((page - 1) * size, page * size)
      .map(({ entry }) => entry),
  };
}
