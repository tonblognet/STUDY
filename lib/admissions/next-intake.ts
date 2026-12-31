import type { DirectoryDetails } from "@/lib/directory/model";
import { z } from "zod";
import { EXAM_SUBJECTS } from "./constants";

// Annual fees are independently published, even before a contest opens.
export function annualTuition(
  profile: DirectoryDetails | undefined,
  year: number,
) {
  return (profile?.admissionFacts ?? []).filter(
    (fact) =>
      fact.universitySlug === profile?.universitySlug &&
      fact.year === year &&
      fact.kind === "tuition" &&
      fact.funding === "paid" &&
      fact.period === "year" &&
      fact.unit === "rub",
  );
}

const exam = z.strictObject({
  subject: z.enum(EXAM_SUBJECTS),
  minimum: z.int().min(0).max(100),
});
const examGroup = z.array(exam).min(1).max(10);
const intakeSource = z.strictObject({
  url: z.httpUrl().refine((value) => {
    const parsed = URL.parse(value);
    return parsed !== null && !parsed.username && !parsed.password;
  }),
  section: z.string().trim().min(1),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
  checkedAt: z.iso.datetime(),
});

// A separately published set of rules, never a fallback for the base year's
// prices, intake, additional exams or outcomes. Each group is one required choice.
export const nextIntakeSchema = z
  .strictObject({
    year: z.int().min(2027).max(2100),
    status: z.literal("verified"),
    funding: z.enum(["paid", "budget"]),
    // Only the count for this exact competition in the cited intake document.
    // For budget admissions use the general competition, excluding quotas.
    places: z.int().nonnegative().optional(),
    // General achievements only. Target quotas and pilot bonuses are separate.
    achievements: z
      .strictObject({
        year: z.int(),
        status: z.literal("verified"),
        maximum: z.int().min(0).max(10),
        source: intakeSource,
      })
      .optional(),
    path: z.literal("ege"),
    applicationsOpen: z.iso.date(),
    applicationsClose: z.iso.date(),
    requirements: z.array(examGroup).min(1).max(10),
    // Only after manual verification that the two competitions are identical.
    // A code or a shared URL by itself never establishes equivalence.
    comparableWith: z
      .strictObject({
        year: z.int(),
        universitySlug: z.string().min(1),
        programSlug: z.string().min(1),
        campus: z.string().min(1),
        code: z.string().min(1),
        form: z.string().min(1),
        funding: z.enum(["paid", "budget"]),
        section: z.string().trim().min(1),
      })
      .optional(),
    source: intakeSource,
  })
  .refine(
    (row) =>
      (!row.achievements || row.achievements.year === row.year) &&
      (!row.comparableWith ||
        (row.comparableWith.year === row.year - 1 &&
          row.comparableWith.funding === row.funding)) &&
      row.applicationsOpen.startsWith(row.year + "-") &&
      row.applicationsClose.startsWith(row.year + "-") &&
      row.applicationsOpen <= row.applicationsClose &&
      new Set(row.requirements.flat().map((exam) => exam.subject)).size ===
        row.requirements.flat().length,
    "Проверь год, сроки подачи и повторяющиеся предметы",
  );

export type NextIntake = z.infer<typeof nextIntakeSchema>;

const date = z.iso.date();
export const intakeDatesSchema = z
  .strictObject({
    sourceUrl: z.httpUrl(),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
    section: z.string().min(1),
    checkedAt: date,
    status: z.literal("verified"),
    year: z.int().min(2027).max(2100),
    program: z.string().min(1),
    form: z.enum(["Очная", "Заочная", "Очно-заочная"]),
    open: date,
    close: date,
    examsFrom: date,
    examsTo: date,
    reserve: date,
  })
  .refine(
    (row) =>
      [row.open, row.close, row.examsFrom, row.examsTo, row.reserve].every(
        (d) => d.startsWith(row.year + "-"),
      ) &&
      row.open < row.close &&
      row.close < row.examsFrom &&
      row.examsFrom <= row.examsTo &&
      row.examsTo < row.reserve,
  );
export type IntakeDates = z.infer<typeof intakeDatesSchema>;

export function publishedExams(profile?: DirectoryDetails) {
  const dates = profile?.intakeDates;
  if (dates?.year !== 2027) return [];
  return (
    profile?.admissionFacts?.filter(
      (fact) =>
        fact.year === dates.year &&
        fact.kind === "minimum_to_apply" &&
        fact.source.sha256 === dates.sha256 &&
        fact.source.url === dates.sourceUrl &&
        fact.form === dates.form,
    ) ?? []
  );
}

export function intakeResult(
  requirements: NextIntake["requirements"],
  scores: Partial<Record<string, number>>,
) {
  const missing: string[] = [];
  const below: string[] = [];
  for (const options of requirements) {
    const valid = ({ subject }: (typeof options)[number]) => {
      const score = scores[subject];
      return (
        score !== undefined &&
        Number.isInteger(score) &&
        score >= 0 &&
        score <= 100
      );
    };
    if (
      options.some(
        (option) => valid(option) && scores[option.subject]! >= option.minimum,
      )
    )
      continue;
    const label = options.map((x) => x.subject).join(" или ");
    if (options.every(valid)) below.push(label);
    else missing.push(label);
  }
  return { missing, below };
}
