import { describe, expect, it } from "vitest";
import itmo from "@/data-sources/release/2026-12/evidence/2026-12-09-itmo-admissions.json";
import factsData from "@/data-sources/admissions/facts.json";
import { programs } from "@/lib/data";
import { additionalExamKey } from "./exams";
import { matchProgram } from "./matching";
import { admissionFactId, admissionFactSchema } from "./facts-schema";

describe("Приём ИТМО в 2026 году", () => {
  const ids = new Set(itmo.programs.map((row) => row.slug));
  const cards = programs.filter((row) => ids.has(row.slug));

  it("оставляет сводные баллы без основания оплаты в архиве и не выдаёт их за бюджетные", () => {
    expect(cards).toHaveLength(22);
    expect(
      cards.every(
        (row) =>
          row.passingScoreValue.value === null &&
          row.passingScoreValue.year === 2025,
      ),
    ).toBe(true);
    expect(cards.flatMap((row) => row.paidPassingHistory ?? [])).toHaveLength(
      0,
    );
    expect(
      cards
        .flatMap((row) =>
          row.passingHistory.map((point) => [
            row.code,
            point.year,
            point.value,
            point.examScale,
          ]),
        )
        .sort(),
    ).toEqual([
      ["03.03.02", 2026, 301, 300],
      ["04.03.01", 2026, 310, 300],
      ["12.03.04", 2026, 287, 300],
    ]);
    const facts = factsData.facts.filter(
      (row) =>
        row.universitySlug === itmo.universitySlug &&
        row.kind === "passing_score" &&
        row.funding === null,
    );
    expect(facts).toHaveLength(95);
    expect(facts.filter((row) => row.year === 2026)).toHaveLength(21);
    for (const row of itmo.additionalRows) {
      const matches = facts.filter(
        (item) =>
          item.code === row.code &&
          item.year === row.year &&
          item.label === row.label,
      );
      expect(matches).toHaveLength(1);
      const { id, ...fact } = admissionFactSchema.parse(matches[0]);
      expect(fact.value).toBe(row.value);
      expect(fact.source.section).toBe(row.section);
      expect(admissionFactId(fact)).toBe(id);
    }
    expect(
      facts.some(
        (row) =>
          row.year === 2025 &&
          ["02.03.03", "09.03.02"].includes(row.code ?? ""),
      ),
    ).toBe(false);
    expect(
      facts.some((row) => row.year === 2026 && row.code === "16.03.01"),
    ).toBe(false);
  });

  it("различает варианты ЕГЭ и требует творческое испытание по дизайну на обоих основаниях", () => {
    const design = cards.find((row) => row.code === "54.03.01")!;
    expect(design.tuition).toBe(599000);
    const exam = design.additionalExams![0];
    expect(exam.title.value).toBe("Рисунок и композиция");
    expect(exam.minimum.value).toBe(60);
    expect(exam.maximum.value).toBe(100);
    const profile = {
      id: "test-itmo",
      name: "Тест",
      scores: { "Русский язык": 75, Литература: 59, История: 85 },
      individualAchievements: 3,
      updatedAt: "2026-12-29T04:00:00Z",
    };
    for (const funding of ["budget", "paid"] as const) {
      const calc = (score: number) =>
        matchProgram(
          design,
          {
            ...profile,
            additionalExamScores: { [additionalExamKey(design, exam)]: score },
          },
          funding,
        );
      expect(matchProgram(design, profile, funding).consideredScore).toBeNull();
      expect(calc(59).eligibility).toBe("ineligible");
      expect(calc(60).consideredScore).toBe(223);
      expect(calc(60).margin).toBeNull();
    }
  });

  it("не распространяет пороги одной программы 01.03.02 на весь договорный набор", () => {
    const math = cards.find((row) => row.code === "01.03.02")!;
    expect(math.examRequirements.every((row) => !row.paidSubjectMinimums)).toBe(
      true,
    );
    const rest = cards.filter((row) => row.code !== "01.03.02");
    expect(
      rest.every((row) => row.individualAchievementsMax.value === 10),
    ).toBe(true);
    for (const row of rest)
      for (const req of row.examRequirements)
        for (const subject of req.subjects)
          expect(req.paidSubjectMinimums?.[subject].value).toBe(60);
  });
});
