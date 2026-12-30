import { open } from "node:fs/promises";
import { isAbsolute } from "node:path";
import { z } from "zod";
import type { Program, University } from "@/lib/data";
import { officialWebsite } from "@/lib/website-health";
import { isReviewed } from "./completeness";

const day = 24 * 60 * 60 * 1000;
const maxBytes = 2 * 1024 * 1024;
const yearInMoscow = new Intl.DateTimeFormat("ru-RU", {
  year: "numeric",
  timeZone: "Europe/Moscow",
});
const text = z.string().trim().min(1).max(500);
const timestamp = z.iso.datetime({ offset: true });

/** One reviewed aggregate per competition group, including all budget quotas.
 * The capacity document and its section pin the count to one published plan.
 * No applicant records, applications, consents or estimates are accepted. */
const entry = z.strictObject({
  programSlug: text,
  universitySlug: text,
  year: z.int().min(2000).max(2099),
  code: text,
  title: text,
  campus: text.nullable(),
  form: text,
  planUrl: z.httpUrl(),
  planSection: text,
  kind: z.literal("enrolled"),
  scope: z.literal("all_budget_places"),
  total: z.int().positive(),
  enrolled: z.int().nonnegative(),
  asOf: timestamp,
  status: z.literal("verified"),
  source: z.strictObject({
    url: z.url({ protocol: /^https$/ }),
    kind: z.enum(["html", "pdf", "xlsx", "csv", "docx"]),
    section: text,
    checkedBy: text,
    checkedAt: timestamp,
  }),
});

export const occupancySchema = z.strictObject({
  schemaVersion: z.literal(1),
  entries: z.array(entry).max(5000),
});

type School = Pick<University, "slug" | "website">;

function isOfficial(url: string, school: School) {
  const site = officialWebsite(school);
  if (!site || !URL.canParse(site)) return false;
  const domain = new URL(site).hostname.replace(/^www\./, "");
  const link = new URL(url);
  return Boolean(
    domain &&
      !link.username &&
      !link.password &&
      !link.port &&
      (link.hostname === domain || link.hostname.endsWith(`.${domain}`)),
  );
}

export function verifiedOccupancy(
  input: unknown,
  program: Program,
  school: School,
  now: Date,
) {
  const parsed = occupancySchema.safeParse(input);
  const plan = program.budgetPlacesValue;
  if (
    !parsed.success ||
    !isReviewed(program) ||
    school.slug !== program.universitySlug ||
    plan.status !== "verified" ||
    plan.year !== program.trust.dataYear ||
    String(plan.year) !== yearInMoscow.format(now)
  )
    return null;

  const rows = parsed.data.entries.filter(
    (row) => row.programSlug === program.slug && row.year === plan.year,
  );
  // A repeated group is ambiguous even if both entries pass the schema.
  if (rows.length !== 1) return null;
  const row = rows[0];
  const asOf = Date.parse(row.asOf);
  const checkedAt = Date.parse(row.source.checkedAt);
  const expiresAt = Math.min(
    asOf + day,
    Date.parse(`${row.year + 1}-01-01T00:00:00+03:00`),
  );
  if (
    row.universitySlug !== school.slug ||
    row.code !== program.code ||
    row.title !== program.title ||
    row.campus !== program.campus ||
    row.form !== program.form ||
    row.planUrl !== plan.sourceUrl ||
    row.planSection !== plan.sourceSection ||
    row.total !== plan.value ||
    row.enrolled > row.total ||
    !isOfficial(row.source.url, school) ||
    !Number.isFinite(asOf) ||
    !Number.isFinite(checkedAt) ||
    yearInMoscow.format(asOf) !== String(row.year) ||
    asOf > checkedAt ||
    checkedAt > now.getTime() ||
    now.getTime() >= expiresAt
  )
    return null;

  return {
    enrolled: row.enrolled,
    total: row.total,
    asOf: row.asOf,
    year: row.year,
    source: row.source.url,
    section: row.source.section,
    expiresAt,
  };
}

export type BudgetOccupancy = NonNullable<ReturnType<typeof verifiedOccupancy>>;

/** Optional server-side feed, replaced atomically by the data editor.
 * Read afresh for each program so withdrawn or stale figures disappear. */
export async function readOccupancy(program: Program, school?: School) {
  const path = process.env.POSTUPAI_OCCUPANCY_FILE;
  if (!path || !isAbsolute(path) || !school) return null;
  try {
    const file = await open(path, "r");
    try {
      const { size } = await file.stat();
      if (!size || size > maxBytes) return null;
      const contents = Buffer.alloc(size + 1);
      const { bytesRead } = await file.read(contents);
      if (bytesRead !== size) return null;
      return verifiedOccupancy(
        JSON.parse(contents.toString("utf8", 0, size)),
        program,
        school,
        new Date(),
      );
    } finally {
      await file.close();
    }
  } catch {
    // Missing or malformed optional input must never take down the card.
    return null;
  }
}
