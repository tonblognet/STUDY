import { calculateCompleteness } from "./completeness";
import type { Program } from "../data";
import type { HistoricalPoint } from "./types";
import type { AdmissionFact } from "./facts";
import links from "@/data-sources/admissions/program-fact-links.json";

type Field =
  | "passingHistory"
  | "paidPassingHistory"
  | "tuition"
  | "budgetPlaces"
  | "paidPlaces"
  | keyof Program["quotas"];
const reviewed: Record<string, Partial<Record<Field, string[]>>> = links;

function sourcedPoint(fact: AdmissionFact, program: Program): HistoricalPoint {
  return {
    value: fact.value,
    year: fact.year,
    status: "verified",
    sourceUrl: fact.source.url,
    sourceName: program.universityShort,
    sourceSection: [fact.code, fact.label, fact.form, fact.source.section]
      .filter(Boolean)
      .join(" · "),
    checkedAt: fact.source.checkedAt,
    retrievedAt: fact.source.checkedAt,
    checkedBy: "Редакция Поступай",
    note: [
      fact.competition ??
        (fact.kind === "passing_score"
          ? "Категория в сводке не указана"
          : null),
      fact.stage ?? (fact.kind === "passing_score" ? "Этап не указан" : null),
      fact.note,
    ]
      .filter(Boolean)
      .join(". "),
  };
}

// Only links reviewed against the published group are eligible. Missing links
// never fall back to a code, an institution-wide average or another form.
export function applyProgramFacts(
  program: Program,
  facts: ReadonlyMap<string, AdmissionFact>,
): Program {
  const fields = reviewed[program.slug];
  if (!fields) return program;
  const result = { ...program, quotas: { ...program.quotas } };
  let reference: HistoricalPoint | undefined;
  for (const [field, ids] of Object.entries(fields) as [Field, string[]][]) {
    for (const id of ids) {
      const row = facts.get(id);
      if (
        !row ||
        row.universitySlug !== program.universitySlug ||
        (row.code && row.code !== program.code) ||
        (row.campus && row.campus !== program.campus) ||
        (row.form && row.form.toLowerCase() !== program.form.toLowerCase())
      )
        throw new Error(`Проверьте привязку ${program.slug}: ${id}`);
      const point = sourcedPoint(row, program);
      if (field === "passingHistory" || field === "paidPassingHistory") {
        if (
          row.kind !== "passing_score" ||
          row.funding !== (field === "passingHistory" ? "budget" : "paid")
        )
          throw new Error(`Основа проходного: ${id}`);
        // An unqualified budget total (e.g. КЦП) can include more than
        // general competition. Preserve it in the labelled archive only.
        if (
          field === "passingHistory" &&
          row.year === program.trust.dataYear - 1 &&
          row.competition === "общий конкурс"
        )
          reference = point;
        const history = result[field] ?? [];
        const existing = history.find(
          (p) => p.year === point.year && p.value !== null,
        );
        if (existing && existing.value !== point.value)
          throw new Error(`Расхождение итогов ${program.slug}: ${id}`);
        if (!existing)
          result[field] = [
            ...history.filter((p) => p.year !== point.year),
            point,
          ].sort((a, b) => a.year - b.year);
        continue;
      }
      if (
        row.year !== program.trust.dataYear ||
        row.funding !==
          (field === "tuition" || field === "paidPlaces" ? "paid" : "budget") ||
        (field === "tuition"
          ? row.kind !== "tuition" || row.period !== "year"
          : row.kind !== "places")
      )
        throw new Error(`Несовместимый показатель: ${id}`);
      if (
        field === "tuition" ||
        field === "budgetPlaces" ||
        field === "paidPlaces"
      ) {
        const current = result[`${field}Value`];
        if (current.status === "verified" && current.value !== point.value)
          throw new Error(`Расхождение ${field}: ${id}`);
        if (current.status !== "verified") {
          result[field] = point.value;
          result[`${field}Value`] = point;
        }
      } else {
        result.quotas[field] = point;
      }
    }
  }
  if (
    reference &&
    result.passingScoreValue.value === null &&
    result.passingScoreValue.status !== "conflicting_sources" &&
    result.passingScoreValue.status !== "not_applicable"
  ) {
    result.passingScore = reference.value;
    result.passingScoreValue = reference;
    result.passingScoreExamScale = null;
  }
  result.previousScores = result.passingHistory.map((p) => ({
    year: p.year,
    score: p.value,
  }));
  if (
    fields.tuition &&
    !result.tuitionHistory.some(
      (p) => p.year === result.tuitionValue.year && p.value !== null,
    )
  )
    result.tuitionHistory = [
      ...result.tuitionHistory.filter(
        (p) => p.year !== result.tuitionValue.year,
      ),
      result.tuitionValue,
    ];
  if (
    fields.budgetPlaces &&
    !result.placesHistory.some(
      (p) => p.year === result.budgetPlacesValue.year && p.value !== null,
    )
  )
    result.placesHistory = [
      ...result.placesHistory.filter(
        (p) => p.year !== result.budgetPlacesValue.year,
      ),
      result.budgetPlacesValue,
    ];
  const quotaSum = [
    result.quotas.special,
    result.quotas.separate,
    result.quotas.target,
  ].reduce((sum, quota) => sum + (quota.value ?? 0), 0);
  if (result.budgetPlaces !== null && quotaSum > result.budgetPlaces) {
    for (const key of ["special", "separate", "target"] as const) {
      const quota = result.quotas[key];
      if (quota.value !== null)
        result.quotas[key] = {
          ...quota,
          status: "conflicting_sources",
          note: `${quota.note}. Сумма опубликованных квот превышает КЦП; разбивка требует проверки.`,
        };
    }
  }
  result.trust = {
    ...result.trust,
    completeness: calculateCompleteness(result).percent,
  };
  if (
    result.trust.note?.includes("Код и название найдены") ||
    result.slug === "mai-applied-math"
  )
    result.trust.note =
      "Подтверждённые условия приведены с годом и источником. Часть условий конкурса требует проверки.";
  if (result.slug === "mipt-applied-math")
    result.trust.note =
      "Места относятся к плану направления ФПМИ. Стоимость подтверждена для обучения на русском языке. Состав конкурсных групп и испытания требуют сверки.";
  return result;
}
