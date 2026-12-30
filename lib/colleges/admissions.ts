import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { officialWebsite } from "@/lib/website-health";
import { getCollege, isOfficialCollegeSource, safeWebsite } from "./registry";

const text = z.string().trim().min(1).max(500);
const year = z.int().min(2000).max(2100);
export const collegePlanSourceSchema = z.strictObject({
  kind: z.enum(["html", "pdf"]),
  status: z.literal("verified"),
  url: z.url({ protocol: /^https$/ }),
  section: text,
  checkedAt: z.iso.datetime({ offset: true }),
  sha256: z.string().regex(/^[a-f0-9]{64}$/),
});

// The regional order is published by Kola Transport College. Its host does
// not generally supply evidence for other colleges in the region.
const murmanskOrder =
  "https://www.ktk51.ru/downloads/zayavlenie_postuplenie/nabor_2026/prikaz_KCP2026_295_27.02.2026.pdf";
const murmanskOrderPages = new Map([
  ["college-105141", "2–3"],
  ["college-110847", "3–4"],
  ["college-105143", "4"],
  ["college-105159", "4–5"],
  ["college-105146", "5–6"],
  ["college-105155", "6–7"],
  ["college-105160", "7"],
  ["college-105147", "7–8"],
  ["college-105148", "8–9"],
  ["college-105149", "10"],
  ["college-105154", "10–11"],
  ["college-110850", "11–12"],
  ["college-105150", "12"],
  ["college-105151", "12–13"],
  ["college-105157", "13"],
  ["college-105158", "13"],
]);

function isMurmanskOrder(
  slug: string,
  year: number,
  source: z.infer<typeof collegePlanSourceSchema>,
) {
  const pages = murmanskOrderPages.get(slug);
  const entry = getCollege(slug);
  return (
    pages !== undefined &&
    entry?.region === "Мурманская область" &&
    year === 2026 &&
    source.kind === "pdf" &&
    source.url === murmanskOrder + "#page=" + pages.split("–")[0] &&
    source.sha256 ===
      "d2681056df07f18e5fbee571f36c53daea3ad5814b702e452a131fe3e33bb8c0" &&
    source.section.includes(`PDF, с. ${pages}. ${entry.name}.`) &&
    isOfficialCollegeSource("college-105144", murmanskOrder)
  );
}

const specialty = {
  code: z.string().regex(/^\d{2}\.0[12]\.\d{2}$/),
  title: text,
  afterGrade: z.union([z.literal(9), z.literal(11)]).nullable(),
};

const planGroup = z
  .strictObject({
    ...specialty,
    form: z.enum(["Очная", "Очно-заочная", "Заочная"]),
    campus: text.nullable(),
    profile: text.optional(),
    qualification: text.nullable(),
    durationMonths: z.int().positive().nullable(),
    selection: text.nullable(),
    note: text.optional(),
    budgetPlaces: z.int().nonnegative().nullable(),
    nonBudgetPlaces: z.int().nonnegative().nullable(),
    tuitionRoubles: z.int().nonnegative().nullable(),
    enrollmentDate: z.iso.date().nullable(),
  })
  .refine(
    (group) =>
      group.budgetPlaces !== null ||
      group.nonBudgetPlaces !== null ||
      group.tuitionRoubles !== null,
    "У группы нет ни плана, ни стоимости",
  );

// A historical row can omit the entry grade or form. Keep it independent
// of the current admission plan instead of attributing it by code alone.
const historicalGroup = z.strictObject({
  ...specialty,
  scores: z
    .array(
      z.strictObject({
        year,
        value: z.number().min(1).max(5).multipleOf(0.01),
      }),
    )
    .min(1),
});

function unique<T>(items: T[], key: (item: T) => string | number) {
  return new Set(items.map(key)).size === items.length;
}

const college = z
  .strictObject({
    slug: z.string().regex(/^college-\d+$/),
    plan: z.strictObject({
      year,
      source: collegePlanSourceSchema,
      additionalSources: z.array(collegePlanSourceSchema).min(1).optional(),
      note: text.optional(),
      tuitionPeriod: z.enum(["first_year", "year"]).nullable(),
      nonBudgetKind: z.enum(["contract", "nonbudget"]),
      groups: z.array(planGroup).min(1),
    }),
    history: z
      .strictObject({
        funding: z.literal("budget"),
        source: collegePlanSourceSchema,
        groups: z.array(historicalGroup).min(1),
      })
      .nullable(),
  })
  .refine(
    ({ plan }) =>
      plan.groups.some((group) => group.tuitionRoubles !== null) ===
      (plan.tuitionPeriod !== null),
    "Стоимость обучения и период оплаты должны быть указаны вместе",
  )
  .refine(({ slug, plan, history }) => {
    const entry = getCollege(slug);
    const site = entry && safeWebsite(officialWebsite(entry));
    if (!site) return false;
    const domain = new URL(site).hostname.replace(/^www\./, "");
    const matches = (url: string) =>
      url.split("#")[0] !== murmanskOrder && isOfficialCollegeSource(slug, url);
    // https://spask.ru/ru/priem/priem-god links to this specific scan.
    // Pin the reviewed document, without trusting the file host in general.
    const linkedOrder =
      slug === "college-109725" &&
      domain === "spask.ru" &&
      plan.year === 2027 &&
      plan.source.kind === "pdf" &&
      plan.source.url === "https://cloud.mail.ru/public/CbGN/3Y7KwPedh" &&
      plan.source.sha256 ===
        "f29316bd58e53b5ec8019bf0d0810be32d04298b4f9137776c664c6fb7946c92";
    return (
      (matches(plan.source.url) ||
        linkedOrder ||
        isMurmanskOrder(slug, plan.year, plan.source)) &&
      (plan.additionalSources ?? []).every((entry) => matches(entry.url)) &&
      unique([plan.source, ...(plan.additionalSources ?? [])], (entry) => {
        const url = new URL(entry.url);
        url.hash = "";
        return url.href;
      }) &&
      (!history || matches(history.source.url))
    );
  }, "Нужна ссылка на официальный сайт колледжа")
  .refine(
    ({ plan }) =>
      unique(plan.groups, ({ code, form, afterGrade, campus, profile }) =>
        JSON.stringify([
          code,
          form,
          afterGrade,
          campus,
          profile?.toLocaleLowerCase("ru"),
        ]),
      ),
    "Повтор группы приёма",
  )
  .refine(
    ({ plan }) =>
      plan.groups.every(
        ({ enrollmentDate }) =>
          !enrollmentDate || enrollmentDate.startsWith(`${plan.year}-`),
      ),
    "Дата зачисления не соответствует году приёма",
  )
  .refine(
    ({ history, plan }) =>
      !history ||
      (unique(history.groups, ({ code, afterGrade }) =>
        JSON.stringify([code, afterGrade]),
      ) &&
        history.groups.every(
          ({ scores }) =>
            unique(scores, (score) => score.year) &&
            scores.every((score) => score.year < plan.year),
        )),
    "Дубли или неверный год в истории проходных баллов",
  );

export const collegeAdmissionsSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    colleges: z.array(college),
  })
  .refine(
    ({ colleges }) =>
      unique(colleges, ({ slug, plan }) => `${slug}:${plan.year}`),
    "Повтор плана колледжа за один год",
  );

export type CollegeAdmissions = z.infer<typeof college>;

const { colleges } = collegeAdmissionsSchema.parse(
  JSON.parse(
    readFileSync(
      join(process.cwd(), "data-sources/colleges/admissions.json"),
      "utf8",
    ),
  ),
);
const bySlug = Map.groupBy(colleges, (entry) => entry.slug);
for (const plans of bySlug.values()) {
  plans.sort((a, b) => b.plan.year - a.plan.year);
}

export const collegeAdmissionYears = [
  ...new Set(colleges.map(({ plan }) => plan.year)),
].sort((a, b) => b - a);

export function getCollegeAdmissionYears(slug: string) {
  return bySlug.get(slug)?.map(({ plan }) => plan.year) ?? [];
}

export function getCollegeAdmissions(slug: string, year?: number) {
  const plans = bySlug.get(slug);
  return year === undefined
    ? plans?.[0]
    : plans?.find(({ plan }) => plan.year === year);
}

export function hasCollegeIntake(slug: string, year?: number, grade?: 9 | 11) {
  return (
    bySlug
      .get(slug)
      ?.some(
        ({ plan }) =>
          (year === undefined || plan.year === year) &&
          (grade === undefined ||
            plan.groups.some((group) => group.afterGrade === grade)),
      ) ?? false
  );
}

export function collegePlansForYear(year: number) {
  return colleges.flatMap(({ slug, plan }) => {
    if (plan.year !== year) return [];
    const college = getCollege(slug);
    if (!college) return [];
    return [{ college, plan }];
  });
}

// A single plan may cover several towns. A shared seat count cannot be
// assigned to either town, even when one is the college's legal address.
export function collegeGroupCity(
  college: { slug: string; city: string | null },
  campus: string | null,
): string | null {
  if (!campus) return college.city;
  if (college.slug === "college-111121") {
    if (campus.startsWith('ГСП "Долгое Ледово"')) return "Долгое Ледово";
    const locality = campus.match(
      /(?:п\.|г\.о\.) (Фряново|Фрязино|Лосино-Петровский),/u,
    );
    if (locality) return locality[1];
    if (/^СП № [3-6] .*г\.о\. Щелково,/u.test(campus)) return "Щёлково";
    return null;
  }
  if (college.slug === "college-101402" && campus.includes(",")) return null;
  if (college.slug === "college-104957" && campus.includes("корпус (ул."))
    return college.city;
  if (college.slug === "college-104958" && campus.includes(", Воскресенск,"))
    return "Воскресенск";
  if (college.slug === "college-104897" && campus.includes("г.Егорьевск,"))
    return "Егорьевск";
  const town = campus.replace(/^г\.\s*/u, "").split(",")[0];
  return /^[А-ЯЁ][а-яё]+(?:[- ][А-ЯЁ][а-яё]+)*$/u.test(town) ? town : null;
}

export const collegePlanCities = [
  ...new Set(
    colleges
      .flatMap(({ slug, plan }) => {
        const college = getCollege(slug);
        return college
          ? plan.groups.map((group) => collegeGroupCity(college, group.campus))
          : [];
      })
      .filter((city): city is string => !!city),
  ),
];

// Only report totals for groups with an explicit seat count in the source.
export function budgetTotal(groups: CollegeAdmissions["plan"]["groups"]) {
  let total = 0;
  for (const { budgetPlaces } of groups) {
    if (budgetPlaces === null) return null;
    total += budgetPlaces;
  }
  return groups.length ? total : null;
}
