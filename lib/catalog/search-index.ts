import { isReviewed } from "@/lib/admissions/completeness";
import { noIntake } from "@/lib/admissions/exams";
import type { AdmissionFact } from "@/lib/admissions/facts";
import { scoreHistory } from "@/lib/admissions/score-history";
import type { UniversityOffering } from "@/lib/directory/model";
import { offeringTrack } from "@/lib/education-pathways";
import { hseExplorerData, hseExplorerRows } from "@/lib/hse-explorer-data";
import type { CatalogSnapshot } from "./types";

/**
 * Search index over everything a visitor can study: the admission programs
 * with reviewed conditions and every directory listing of every university.
 * Rows are compact and prepared once per catalog generation; the pages filter
 * and paginate them on the server and never send the whole list to a browser.
 */
export const listingLevels = [
  { key: "bachelor", label: "Бакалавриат" },
  { key: "specialist", label: "Специалитет" },
  { key: "basic", label: "Базовое высшее образование" },
  { key: "master", label: "Магистратура" },
  { key: "postgraduate", label: "Аспирантура" },
  { key: "residency", label: "Ординатура" },
  { key: "college", label: "СПО в вузах" },
  { key: "other", label: "Другое" },
] as const;
export type ListingLevel = (typeof listingLevels)[number]["key"];

export const listingForms = [
  { key: "full", label: "Очная" },
  { key: "part", label: "Очно-заочная" },
  { key: "distance", label: "Заочная" },
  { key: "online", label: "Онлайн" },
] as const;
export type ListingForm = (typeof listingForms)[number]["key"];

export type FundingSummary = {
  /** Latest published passing score: a single value or a range of groups. */
  score?: { year: number; min: number; max: number };
  places?: { year: number | null; value: number };
  /** Annual price in roubles. */
  tuition?: { year: number | null; min: number; max: number };
};

export type SearchRow = {
  id: string;
  /** `program` has its own page with reviewed admission conditions. */
  kind: "program" | "listing";
  universitySlug: string;
  code: string;
  title: string;
  profile: string | null;
  level: ListingLevel;
  forms: ListingForm[];
  duration: string | null;
  budget: FundingSummary | null;
  paid: FundingSummary | null;
  sourceUrl: string;
  sourceYear: number | null;
  /** Date of the last check, YYYY-MM-DD; empty when the source gives none. */
  checkedAt: string;
  /** Section of the university page that shows the record, when not the listing. */
  section?: "programs";
  /**
   * The editors have reviewed the program card: the same rule as the
   * «Проверено» mark on the program page. Absent on every other row.
   */
  verified?: true;
  nextIntake?: {
    year: number;
    funding: "paid" | "budget";
    places?: number;
    sourceUrl: string;
    checkedAt: string;
  };
};

/** Stored form: source addresses repeat on every row of a university. */
export type StoredSearchRows = {
  urls: string[];
  rows: Array<Omit<SearchRow, "sourceUrl"> & { url: number }>;
};

export function packSearchRows(rows: SearchRow[]): StoredSearchRows {
  const urls = new Map<string, number>();
  return {
    rows: rows.map(({ sourceUrl, ...row }) => {
      if (!urls.has(sourceUrl)) urls.set(sourceUrl, urls.size);
      return { ...row, url: urls.get(sourceUrl)! };
    }),
    urls: [...urls.keys()],
  };
}

export function unpackSearchRows(stored: StoredSearchRows): SearchRow[] {
  return stored.rows.map(({ url, ...row }) => ({
    ...row,
    sourceUrl: stored.urls[url],
  }));
}

export function normalizeSearchText(value: string): string {
  return value
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[«»"'()]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * The level of a listing. The published label decides when it names exactly
 * one level; a combined statutory label («специалитет, магистратура») is
 * resolved by the second pair of the classifier code, which encodes the level.
 */
export function listingLevel(
  level: string,
  code?: string | null,
): ListingLevel {
  const text = normalizeSearchText(level);
  if (/дополнительн|переподготов|повышени[ея] квалификац|mba/.test(text))
    return "other";
  if (/ординатур|ассистентур/.test(text)) return "residency";
  const byCode = /^\d{2}\.(\d{2})\.\d{2}$/.exec((code ?? "").trim())?.[1];
  if (byCode === "08" || byCode === "09") return "residency";
  const track = offeringTrack(level, code);
  if (track === "master") return "master";
  if (track === "aspirantura" || track === "doctorate") return "postgraduate";
  if (track === "college") return "college";
  const basic = /базовое высшее/.test(text);
  const bachelor = /бакалавр/.test(text);
  const specialist = /специалитет|специалист(?!ов среднего)/.test(text);
  const master = /магистр|специализированное высшее/.test(text);
  const named = [bachelor, specialist, master, basic].filter(Boolean).length;
  if (basic && named === 1) return "basic";
  if (named === 1)
    return bachelor ? "bachelor" : specialist ? "specialist" : "master";
  switch (byCode) {
    case "01":
    case "02":
      return "college";
    case "03":
      return "bachelor";
    case "04":
      return "master";
    case "05":
      return "specialist";
    case "06":
    case "07":
      return "postgraduate";
  }
  if (/^\d\.\d{1,2}\.\d{1,2}\.?$/.test((code ?? "").trim()))
    return "postgraduate";
  return "other";
}

/** Study forms named in one listing cell, in the canonical order. */
export function listingFormKeys(value: string | null): ListingForm[] {
  const text = normalizeSearchText(value ?? "")
    .replace(/очно[\s-]*заочн[а-я]*/g, " #part ")
    .replace(/заочн[а-я]*/g, " #distance ")
    .replace(/очн[а-я]*/g, " #full ")
    .replace(/онлайн|дистанционн[а-я]*/g, " #online ");
  return listingForms
    .map((form) => form.key)
    .filter((key) => text.includes(`#${key}`));
}

function factCodes(fact: AdmissionFact): string[] {
  return (fact.code ?? "").split(/[\s,/;]+/).filter(Boolean);
}

/** Latest published results of one direction code at one university. */
function summarizeFacts(
  facts: AdmissionFact[],
  funding: "budget" | "paid",
): FundingSummary | null {
  if (!facts.length) return null;
  const own = facts.filter((fact) => fact.funding === funding);
  if (!own.length) return null;
  const summary: FundingSummary = {};
  const scores = own.filter((fact) => fact.kind === "passing_score");
  if (scores.length) {
    const year = Math.max(...scores.map((fact) => fact.year));
    const values = scores
      .filter((fact) => fact.year === year)
      .map((fact) => fact.value);
    summary.score = {
      year,
      min: Math.min(...values),
      max: Math.max(...values),
    };
  }
  const prices = own.filter(
    (fact) => fact.kind === "tuition" && fact.period === "year",
  );
  if (prices.length) {
    const year = Math.max(...prices.map((fact) => fact.year));
    const values = prices
      .filter((fact) => fact.year === year)
      .map((fact) => fact.value);
    summary.tuition = {
      year,
      min: Math.min(...values),
      max: Math.max(...values),
    };
  }
  return summary;
}

function known<T>(field?: { value: T | null; status?: string }): T | null {
  return field && field.value !== null ? field.value : null;
}

export type OfferingSource = {
  universitySlug: string;
  offerings: readonly UniversityOffering[];
};

type SearchCatalog = Pick<
  CatalogSnapshot,
  "programs" | "universities" | "directoryDetails"
>;

export function buildSearchRows(
  catalog: SearchCatalog,
  sets: Iterable<OfferingSource>,
): SearchRow[] {
  const builder = createSearchBuilder(catalog);
  for (const set of sets) builder.append(set);
  return builder.rows;
}

/** One builder per revision, also used to consume bounded batches from PostgreSQL. */
export function createSearchBuilder(catalog: SearchCatalog) {
  const universities = new Set(catalog.universities.map((row) => row.slug));
  const rows: SearchRow[] = [];
  const covered = new Map<string, Set<ListingForm>>();

  for (const program of catalog.programs) {
    if (!universities.has(program.universitySlug)) continue;
    const level = listingLevel(program.level, program.code);
    const identity = `${program.universitySlug}|${program.code}|${level}`;
    const coveredForms = covered.get(identity) ?? new Set<ListingForm>();
    const forms = listingFormKeys(program.form);
    for (const form of forms) coveredForms.add(form);
    covered.set(identity, coveredForms);
    const budget: FundingSummary = {};
    const paid: FundingSummary = {};
    // The latest published result, the same one the program page shows.
    const latest = (funding: "budget" | "paid") =>
      scoreHistory(program, funding).find((point) => point.value !== null);
    const score = latest("budget");
    if (score?.value != null)
      budget.score = { year: score.year, min: score.value, max: score.value };
    const budgetPlaces = known(program.budgetPlacesValue);
    if (budgetPlaces !== null && budgetPlaces > 0)
      budget.places = {
        year: program.budgetPlacesValue.year,
        value: budgetPlaces,
      };
    const paidScore = latest("paid");
    if (paidScore?.value != null)
      paid.score = {
        year: paidScore.year,
        min: paidScore.value,
        max: paidScore.value,
      };
    const paidPlaces = known(program.paidPlacesValue);
    if (paidPlaces !== null && paidPlaces > 0)
      paid.places = { year: program.paidPlacesValue.year, value: paidPlaces };
    const tuition = known(program.tuitionValue);
    if (tuition !== null)
      paid.tuition = {
        year: program.tuitionValue.year,
        min: tuition,
        max: tuition,
      };
    rows.push({
      id: `p:${program.slug}`,
      kind: "program",
      universitySlug: program.universitySlug,
      code: program.code,
      title: program.title,
      profile: program.faculty,
      level,
      forms,
      duration: program.duration || null,
      budget:
        !noIntake(program.budgetPlacesValue, program.trust.dataYear) &&
        Object.keys(budget).length
          ? budget
          : null,
      paid:
        !noIntake(program.paidPlacesValue, program.trust.dataYear) &&
        Object.keys(paid).length
          ? paid
          : null,
      sourceUrl: program.sourceUrl,
      sourceYear: program.trust.dataYear,
      checkedAt: program.trust.checkedAt.slice(0, 10),
      ...(program.nextIntake
        ? {
            nextIntake: {
              year: program.nextIntake.year,
              funding: program.nextIntake.funding,
              ...(program.nextIntake.places !== undefined
                ? { places: program.nextIntake.places }
                : {}),
              sourceUrl: program.nextIntake.source.url,
              checkedAt: program.nextIntake.source.checkedAt.slice(0, 10),
            },
          }
        : {}),
      ...(isReviewed(program) ? { verified: true as const } : {}),
    });
  }

  const factsByUniversity = new Map<string, Map<string, AdmissionFact[]>>();
  for (const details of catalog.directoryDetails) {
    if (!details.admissionFacts?.length) continue;
    const byCode = new Map<string, AdmissionFact[]>();
    for (const fact of details.admissionFacts)
      for (const code of factCodes(fact)) {
        const group = byCode.get(code);
        if (group) group.push(fact);
        else byCode.set(code, [fact]);
      }
    factsByUniversity.set(details.universitySlug, byCode);
  }

  const verified = <T>(field?: { value: T | null; status: string }) =>
    field && field.status === "verified" && field.value !== null
      ? field.value
      : null;

  // A university with its own admission resources (HSE) publishes master's
  // prices, places and exams next to its listings: the same projection as its
  // page, so the search shows what the page shows.
  for (const details of catalog.directoryDetails) {
    const resources = details.admissionResources;
    if (!resources || !universities.has(details.universitySlug)) continue;
    const data = hseExplorerData(
      [],
      details.offerings,
      resources.masterTuition,
    );
    const published = new Map(
      details.offerings.map((offering) => [offering.id, offering]),
    );
    const merged = new Map<string, SearchRow>();
    for (const row of hseExplorerRows([], data.offerings, data.masterTuition)) {
      const source = published.get(row.id);
      const level = listingLevel(row.level, row.code);
      if (covered.has(`${details.universitySlug}|${row.code}|${level}`))
        continue;
      const profile =
        row.offering?.profile &&
        normalizeSearchText(row.offering.profile) !==
          normalizeSearchText(row.title)
          ? row.offering.profile
          : (row.faculty ?? null);
      const forms = listingFormKeys(row.form);
      const key = JSON.stringify([
        level,
        row.code,
        normalizeSearchText(row.title),
        row.campus,
      ]);
      const existing = merged.get(key);
      if (existing) {
        existing.forms = listingForms
          .map((form) => form.key)
          .filter(
            (form) => existing.forms.includes(form) || forms.includes(form),
          );
        continue;
      }
      const tuitionFact =
        row.masterTuition?.tuition ?? row.admission?.annualTuition;
      const budgetFact =
        row.masterTuition?.budgetPlaces ?? row.admission?.budgetPlaces;
      const paidFact =
        row.masterTuition?.paidPlaces ?? row.admission?.paidPlaces;
      const budget: FundingSummary = {};
      const paid: FundingSummary = {};
      const budgetPlaces = verified(budgetFact);
      if (budgetPlaces !== null && budgetPlaces > 0)
        budget.places = { year: budgetFact!.year, value: budgetPlaces };
      const paidPlaces = verified(paidFact);
      if (paidPlaces !== null && paidPlaces > 0)
        paid.places = { year: paidFact!.year, value: paidPlaces };
      const tuition = verified(tuitionFact);
      if (tuition !== null)
        paid.tuition = { year: tuitionFact!.year, min: tuition, max: tuition };
      merged.set(key, {
        id: `l:${details.universitySlug}:${row.id}`,
        kind: "listing",
        universitySlug: details.universitySlug,
        code: row.code,
        title:
          row.campus && row.campus !== "Кампус уточняется"
            ? `${row.title} (${row.campus})`
            : row.title,
        profile,
        level,
        forms,
        duration: row.duration,
        budget: Object.keys(budget).length ? budget : null,
        paid:
          Object.keys(paid).length || row.offering?.publishedPrice
            ? paid
            : null,
        sourceUrl: row.sourceUrl,
        sourceYear:
          (tuition !== null ? tuitionFact!.year : null) ??
          source?.sourceYear ??
          null,
        checkedAt: (source?.checkedAt ?? "").slice(0, 10),
        section: "programs",
      });
    }
    rows.push(...merged.values());
  }

  const inline = catalog.directoryDetails
    .filter(
      (details) =>
        !details.offeringSet &&
        !details.admissionResources &&
        details.offerings.length,
    )
    .map((details) => ({
      universitySlug: details.universitySlug,
      offerings: details.offerings,
    }));

  // The same published labels occur across many thousands of listings.
  // A combined level label can mean different things for different codes.
  const levels = new Map<string, Map<string, ListingLevel>>();
  const formKeys = new Map<string | null, ListingForm[]>();
  const titles = new Map<string, string>();
  function append(set: OfferingSource) {
    if (!universities.has(set.universitySlug)) return;
    const facts = factsByUniversity.get(set.universitySlug);
    const merged = new Map<string, SearchRow>();
    for (const offering of set.offerings) {
      let byCode = levels.get(offering.level);
      if (!byCode) {
        byCode = new Map();
        levels.set(offering.level, byCode);
      }
      let level = byCode.get(offering.code);
      if (!level) {
        level = listingLevel(offering.level, offering.code);
        byCode.set(offering.code, level);
      }
      const overlap = covered.get(
        `${set.universitySlug}|${offering.code}|${level}`,
      );
      let listed = formKeys.get(offering.forms);
      if (!listed) {
        listed = listingFormKeys(offering.forms);
        formKeys.set(offering.forms, listed);
      }
      const forms = overlap
        ? listed.filter((form) => !overlap.has(form))
        : listed.slice();
      if (overlap && !forms.length) continue;
      let titleText = titles.get(offering.title);
      if (titleText === undefined) {
        titleText = normalizeSearchText(offering.title);
        titles.set(offering.title, titleText);
      }
      const profileText = offering.profile
        ? normalizeSearchText(offering.profile)
        : "";
      const profile =
        offering.profile && profileText !== titleText ? offering.profile : null;
      const key = JSON.stringify([
        level,
        offering.code,
        titleText,
        profile ? profileText : "",
        offering.campus ?? "",
      ]);
      const existing = merged.get(key);
      if (existing) {
        existing.forms = listingForms
          .map((form) => form.key)
          .filter(
            (form) => existing.forms.includes(form) || forms.includes(form),
          );
        if ((offering.sourceYear ?? 0) > (existing.sourceYear ?? 0)) {
          existing.sourceYear = offering.sourceYear;
          existing.sourceUrl = offering.sourceUrl;
          existing.checkedAt = offering.checkedAt.slice(0, 10);
        }
        continue;
      }
      // The confirmed competition may have a different form. Never assign
      // its places or fees to the remaining forms of a directory listing.
      const related = overlap ? [] : (facts?.get(offering.code) ?? []);
      const budget: FundingSummary = summarizeFacts(related, "budget") ?? {};
      const paid: FundingSummary = summarizeFacts(related, "paid") ?? {};
      const details =
        forms.length === listed.length ? offering.admissionDetails : undefined;
      const budgetPlaces = known(details?.budgetPlaces);
      if (budgetPlaces !== null && budgetPlaces > 0)
        budget.places = {
          year: details!.budgetPlaces!.year,
          value: budgetPlaces,
        };
      const paidPlaces = known(details?.paidPlaces);
      if (paidPlaces !== null && paidPlaces > 0)
        paid.places = { year: details!.paidPlaces!.year, value: paidPlaces };
      const tuition = known(details?.annualTuition);
      if (tuition !== null && !paid.tuition)
        paid.tuition = {
          year: details!.annualTuition!.year,
          min: tuition,
          max: tuition,
        };
      merged.set(key, {
        id: `l:${set.universitySlug}:${offering.id}`,
        kind: "listing",
        universitySlug: set.universitySlug,
        code: offering.code,
        title: offering.title,
        profile,
        level,
        forms,
        duration: offering.duration,
        budget: Object.keys(budget).length ? budget : null,
        paid:
          Object.keys(paid).length ||
          (forms.length === listed.length && offering.publishedPrice)
            ? paid
            : null,
        sourceUrl: offering.sourceUrl,
        sourceYear: offering.sourceYear,
        checkedAt: offering.checkedAt.slice(0, 10),
      });
    }
    rows.push(...merged.values());
  }
  for (const set of inline) append(set);
  return { rows, append };
}
