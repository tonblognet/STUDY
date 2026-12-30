import { readFileSync } from "node:fs";
import { join } from "node:path";
import { officialWebsite } from "@/lib/website-health";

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

// Several institutions share a regional portal. The path in the directory is
// part of the college's identity on that host.
export function isOfficialCollegeSource(slug: string, value: string) {
  const entry = getCollege(slug);
  const website = entry && safeWebsite(officialWebsite(entry));
  const source = safeWebsite(value);
  if (!website || !source) return false;
  const site = new URL(website);
  const url = new URL(source);
  const domain = site.hostname.replace(/^www\./, "");
  const folder = site.pathname.replace(/\/(?:index\.html)?$/, "");
  return (
    url.protocol === "https:" &&
    !url.port &&
    (url.hostname === domain || url.hostname.endsWith(`.${domain}`)) &&
    (url.pathname === folder || url.pathname.startsWith(`${folder}/`)) &&
    !/%(?:25|2e|2f|5c)/i.test(url.pathname)
  );
}
