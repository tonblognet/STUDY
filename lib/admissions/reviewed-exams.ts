import review from "@/data-sources/release/2026-12/evidence/2026-12-30-exam-review.json";
import type { Program } from "../data";
import type { ExamRequirement, SourcedValue } from "./types";

const bySlug = new Map(review.rows.map((row) => [row.slug, row]));

// Each approval names a contest and a particular historical result. Neither
// a match by code alone nor a matching number of exams establishes continuity.
export function applyReviewedExams(program: Program): Program {
  const row = bySlug.get(program.slug);
  if (!row) return program;
  const score = program.paidPassingHistory?.find(
    (p) => p.year === review.referenceYear,
  );
  if (
    row.university !== program.universitySlug ||
    row.code !== program.code ||
    row.title !== program.title ||
    review.year !== program.trust.dataYear ||
    review.form !== program.form ||
    review.campus !== program.campus ||
    review.language !== program.language ||
    (row.paidScore2025 !== undefined &&
      (score?.status !== "verified" ||
        score.value !== row.paidScore2025 ||
        score.sourceUrl !== row.scoreSource)) ||
    (row.generalScore2025 !== undefined &&
      (program.passingScoreValue.status !== "verified" ||
        program.passingScoreValue.year !== review.referenceYear ||
        program.passingScoreValue.value !== row.generalScore2025 ||
        program.passingScoreValue.sourceUrl !== row.generalSource)) ||
    review.status !== "verified"
  )
    throw new Error(`Изменилась конкурсная группа ${program.slug}`);

  const current =
    row.university === "sechenov"
      ? review.sources.sechenov.current
      : review.sources.glazunov.current;
  const source = {
    year: review.year,
    sourceKind: "pdf" as const,
    sourceName: program.universityShort,
    sourceUrl: current.url,
    sourceDocumentTitle: "Правила приёма на 2026/27 учебный год",
    sourceSection: `Приложение 2, стр. ${row.pages2026.join("–")}, ${row.code} · ${row.title}`,
    checkedAt: current.checkedAt,
    retrievedAt: current.checkedAt,
    checkedBy: "Редакция Поступай",
  };
  const result = { ...program };
  if (row.university === "sechenov" && !program.examRequirements.length) {
    const absent = {
      ...source,
      value: null,
      status: "not_applicable" as const,
    };
    result.dviValue = absent;
    result.dviMax = absent;
    result.examRequirements = row.ege2026.map((group, i): ExamRequirement => {
      const minimums: Record<string, SourcedValue<number>> = {};
      for (const [subject, value] of Object.entries(group)) {
        minimums[subject] = { ...source, value, status: "verified" };
      }
      const subjects = Object.keys(group);
      return {
        id: `${row.slug}-exam-${i + 1}`,
        label:
          subjects.length === 1 ? "Обязательный предмет" : "Предмет по выбору",
        subjects,
        required: true,
        minimum: subjects.length === 1 ? minimums[subjects[0]] : absent,
        subjectMinimums: minimums,
        paidSubjectMinimums: minimums,
      };
    });
    result.subjects = result.examRequirements.flatMap(
      (group) => group.subjects,
    );
  }
  const additional = result.additionalExams ?? [];
  if (
    result.examRequirements.length !== row.ege2026.length ||
    result.examRequirements.some((exam, i) => {
      const expected: Record<string, number | undefined> = row.ege2026[i];
      return (
        !exam.required ||
        exam.subjects.length !== Object.keys(expected).length ||
        exam.subjects.some(
          (subject) =>
            expected[subject] === undefined ||
            expected[subject] !== exam.paidSubjectMinimums?.[subject]?.value,
        )
      );
    }) ||
    additional.length !== row.dvi.length ||
    additional.some(
      (exam, i) =>
        exam.title.value !== row.dvi[i] ||
        exam.maximum.value !== review.maximumPerExam,
    )
  )
    throw new Error(`Изменились испытания ${row.slug}`);

  const examScale =
    (row.ege2026.length + row.dvi.length) * review.maximumPerExam;
  if (row.generalScore2025 !== undefined)
    result.passingScoreExamScale = examScale;
  if (row.paidScore2025 !== undefined)
    result.paidPassingHistory = program.paidPassingHistory?.map((p) =>
      p === score ? { ...p, examScale } : p,
    );
  return result;
}
