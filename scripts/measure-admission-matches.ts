import { generatedCatalog } from "../lib/catalog/generated";
import { EXAM_SUBJECTS } from "../lib/admissions/constants";
import { getAdditionalExams, additionalExamKey } from "../lib/admissions/exams";
import { matchProgram } from "../lib/admissions/matching";
import { isCurrentFact } from "../lib/admissions/exams";
import type { ScoreSet } from "../lib/admissions/types";
import type { Program } from "../lib/data";

// Isolated, synthetic scores. This measures the ability to compute a sum or
// compare it to a prior result, never the number of seats or odds of admission.
const { programs } = generatedCatalog();
const universities = (rows: Program[]) =>
  new Set(rows.map((p) => p.universitySlug)).size;
const years = new Set(
  programs.flatMap((p) => [
    p.trust.dataYear,
    ...(p.nextIntake ? [p.nextIntake.year] : []),
  ]),
);
for (const year of [...years].sort()) {
  for (const funding of ["budget", "paid"] as const) {
    const candidates = programs.filter(
      (p) =>
        p.trust.dataYear === year ||
        (p.nextIntake?.year === year && p.nextIntake.funding === funding),
    );
    const sums: Program[] = [],
      confirmed: Program[] = [],
      comparisons: Program[] = [];
    for (const program of programs) {
      const profile: ScoreSet = {
        id: "synthetic",
        name: "Тест",
        foreignLanguage: "Английский",
        updatedAt: "2026-01-01T00:00:00Z",
        scores: Object.fromEntries(
          EXAM_SUBJECTS.map((subject) => [subject, 100]),
        ),
        individualAchievements: 0,
        additionalExamScores: Object.fromEntries(
          getAdditionalExams(program, funding).flatMap((exam) =>
            exam.maximum.value === null
              ? []
              : [[additionalExamKey(program, exam), exam.maximum.value]],
          ),
        ),
      };
      const result = matchProgram(program, profile, funding, year);
      if (result.consideredScore === null) continue;
      sums.push(program);
      const current =
        funding === "budget"
          ? program.budgetPlacesValue
          : program.paidPlacesValue;
      const places =
        program.trust.dataYear === year
          ? isCurrentFact(current, year)
            ? current.value
            : null
          : program.nextIntake?.year === year &&
              program.nextIntake.funding === funding
            ? program.nextIntake.places
            : null;
      if (places != null && places > 0) confirmed.push(program);
      if (result.margin !== null) {
        if (places == null || places <= 0)
          throw new Error("Сравнение без подтверждённых мест: " + program.slug);
        comparisons.push(program);
      }
    }
    console.log(
      JSON.stringify({
        year,
        funding,
        evaluated: programs.length,
        cards: candidates.length,
        sums: sums.length,
        sumUniversities: universities(sums),
        sumsWithPlaces: confirmed.length,
        universitiesWithPlaces: universities(confirmed),
        comparisons: comparisons.length,
        comparisonUniversities: universities(comparisons),
        comparisonsByUniversity: Object.fromEntries(
          [...new Set(comparisons.map((p) => p.universitySlug))]
            .sort()
            .map((slug) => [
              slug,
              comparisons.filter((p) => p.universitySlug === slug).length,
            ]),
        ),
      }),
    );
  }
}
