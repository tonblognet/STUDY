import { readFileSync } from "node:fs";
import { join } from "node:path";
import { z } from "zod";
import { officialWebsite } from "@/lib/website-health";
import { branchesByHead, getCollege, safeWebsite } from "./registry";
import { collegePlanSourceSchema } from "./admissions";

const slug = z.string().regex(/^college-\d+$/);
const group = z.strictObject({
  code: z.string().regex(/^\d{5}$/),
  title: z.string().trim().min(1).max(500),
  campus: z.string().trim().min(1).max(200),
  branchSlug: slug.nullable(),
  form: z.enum(["Очная", "Очно-заочная", "Заочная"]).optional(),
  requirement: z.string().trim().min(1).max(500).optional(),
  durationMonths: z.int().positive(),
  budgetPlaces: z.int().nonnegative(),
});

// Профессиональное обучение по адаптированным программам ведётся отдельно
// от СПО. Из кода профессии или срока нельзя вывести класс и форму приёма.
const plan = z
  .strictObject({
    slug,
    year: z.int().min(2000).max(2100),
    source: collegePlanSourceSchema,
    groups: z.array(group).min(1),
  })
  .refine(({ slug, source }) => {
    const college = getCollege(slug);
    const website = college && safeWebsite(officialWebsite(college));
    if (!website || !safeWebsite(source.url)) return false;
    const host = new URL(website).hostname.replace(/^www\./, "");
    const url = new URL(source.url);
    return (
      !url.port && (url.hostname === host || url.hostname.endsWith(`.${host}`))
    );
  }, "Нужен официальный источник головного колледжа")
  .refine(
    ({ slug, groups }) =>
      groups.every(
        ({ branchSlug }) =>
          branchSlug === null ||
          branchesByHead
            .get(slug)
            ?.some((branch) => branch.slug === branchSlug),
      ),
    "Филиал не связан с головным колледжем",
  )
  .refine(
    ({ groups }) =>
      new Set(
        groups.map(({ code, campus, branchSlug }) =>
          JSON.stringify([code, campus, branchSlug]),
        ),
      ).size === groups.length,
    "Повтор профессии на одной площадке",
  );

export const collegeVocationalTrainingSchema = z
  .strictObject({
    schemaVersion: z.literal(1),
    plans: z.array(plan),
  })
  .refine(
    ({ plans }) =>
      new Set(plans.map(({ slug, year }) => `${slug}:${year}`)).size ===
      plans.length,
    "Повтор плана профессионального обучения",
  );

export type CollegeVocationalTraining = z.infer<typeof plan>;

const { plans } = collegeVocationalTrainingSchema.parse(
  JSON.parse(
    readFileSync(
      join(process.cwd(), "data-sources/colleges/vocational-training.json"),
      "utf8",
    ),
  ),
);
plans.sort((a, b) => b.year - a.year);

export function getCollegeVocationalTraining(slug: string, year?: number) {
  return plans.find(
    (plan) => plan.slug === slug && (year === undefined || plan.year === year),
  );
}

export function vocationalPlansForYear(year: number) {
  return plans
    .filter((plan) => plan.year === year)
    .map((plan) => ({
      plan,
      college: getCollege(plan.slug)!,
    }));
}
