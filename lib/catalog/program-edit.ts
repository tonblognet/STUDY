import { z } from "zod";
import { sourcedSchema } from "./schema";
import { CatalogError, type CatalogSnapshot } from "./types";
import { calculateCompleteness } from "@/lib/admissions/completeness";

export const programEditSchema = z
  .object({
    baseRevisionId: z.string().min(1),
    field: z.enum([
      "tuition",
      "budgetPlaces",
      "paidPlaces",
      "passingHistory",
      "paidPassingHistory",
      "special",
      "separate",
      "target",
      "general",
    ]),
    fact: sourcedSchema(z.number().nonnegative()).refine(
      (fact) => Boolean(fact.sourceKind && fact.sourceSection?.trim()),
      "Нужны тип источника и раздел документа",
    ),
    generalCompetition: z.boolean().optional(),
    reason: z.string().trim().min(10).max(2000),
  })
  .strict();

export function applyProgramEdit(
  snapshot: CatalogSnapshot,
  id: string,
  edit: z.infer<typeof programEditSchema>,
) {
  const next = structuredClone(snapshot);
  const program = next.programs.find(
    (item) => item.id === id || item.slug === id,
  );
  if (!program) throw new CatalogError("Программа не найдена", 404);
  const { field, fact } = edit;
  if (field === "passingHistory" || field === "paidPassingHistory") {
    if (
      fact.year > program.trust.dataYear ||
      (fact.value !== null &&
        (!Number.isInteger(fact.value) || fact.value > 510))
    )
      throw new CatalogError("Проверьте год и сумму проходного балла");
    if (
      fact.value !== null &&
      (!fact.note?.trim() ||
        !["verified", "conflicting_sources"].includes(fact.status))
    )
      throw new CatalogError(
        "Укажите подтверждение, категорию и этап результата, включая неизвестный этап",
      );
    program[field] = [
      ...(program[field] ?? []).filter((p) => p.year !== fact.year),
      fact,
    ].sort((a, b) => a.year - b.year);
    if (field === "passingHistory") {
      program.previousScores = program.passingHistory.map((p) => ({
        year: p.year,
        score: p.value,
      }));
      if (
        fact.year === program.trust.dataYear - 1 ||
        fact.year === program.passingScoreValue.year
      ) {
        const reference = edit.generalCompetition
          ? fact
          : {
              ...fact,
              value: null,
              status: "pending_review" as const,
              note: "Проходной общего конкурса требует подтверждения.",
            };
        program.passingScoreValue = reference;
        program.passingScore =
          reference.status === "verified" ? reference.value : null;
        program.passingScoreExamScale = edit.generalCompetition
          ? (fact.examScale ?? null)
          : null;
      }
    }
  } else {
    if (fact.year !== program.trust.dataYear)
      throw new CatalogError(
        "Год значения должен совпадать с кампанией программы",
      );
    if (
      field !== "tuition" &&
      fact.value !== null &&
      !Number.isInteger(fact.value)
    )
      throw new CatalogError("Число мест должно быть целым");
    if (
      field === "tuition" ||
      field === "budgetPlaces" ||
      field === "paidPlaces"
    ) {
      program[`${field}Value`] = fact;
      program[field] = fact.status === "verified" ? fact.value : null;
      if (field !== "paidPlaces") {
        const history =
          field === "tuition" ? "tuitionHistory" : "placesHistory";
        program[history] = [
          ...program[history].filter((point) => point.year !== fact.year),
          fact,
        ];
      }
    } else program.quotas[field] = fact;
  }
  program.updatedAt = edit.fact.checkedAt;
  program.trust.completeness = calculateCompleteness(program).percent;
  // A single corrected field cannot establish that the whole program is verified.
  program.trust.status = "pending_review";
  program.verified = false;
  return next;
}
