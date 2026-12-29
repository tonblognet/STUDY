import { describe, expect, it } from "vitest";
import { programs } from "@/lib/data";
import { additionalExamKey, getAdditionalExams } from "./exams";
import { matchProgram } from "./matching";
import { EXAM_SUBJECTS } from "./constants";

describe("Творческие и профессиональные конкурсы СПбГУ 2026", () => {
  const cards = programs.filter(
    (p) =>
      p.universitySlug === "russia-1771" &&
      /^(49|52|53|54)\./.test(p.code) &&
      p.additionalExams?.length,
  );
  const fullProfile = (p: (typeof cards)[number]) => ({
    id: "test",
    name: "Тест",
    scores: Object.fromEntries(EXAM_SUBJECTS.map((s) => [s, 100])),
    individualAchievements: 0,
    updatedAt: "2026-12-29T05:19:00Z",
    additionalExamScores: Object.fromEntries(
      getAdditionalExams(p).map((t) => [additionalExamKey(p, t), 100]),
    ),
  });
  it("учитывает каждое испытание, нули в плане и отдельный минимум для договора", () => {
    expect(cards).toHaveLength(11);
    expect(cards.flatMap((p) => p.additionalExams!)).toHaveLength(28);
    expect(cards.reduce((n, p) => n + p.budgetPlaces!, 0)).toBe(54);
    expect(cards.reduce((n, p) => n + p.paidPlaces!, 0)).toBe(98);
    const acting = cards.find((p) => p.slug === "spbu-52-05-01-5280")!;
    const profile = fullProfile(acting);
    expect(matchProgram(acting, profile, "budget").consideredScore).toBeNull();
    expect(matchProgram(acting, profile, "paid")).toMatchObject({
      consideredScore: 500,
      passingScore: 295,
      margin: 205,
    });
    const exam = acting.additionalExams![1];
    expect(exam.minimum.value).toBeNull();
    expect(exam.paidMinimum?.value).toBe(50);
    expect(
      matchProgram(
        acting,
        {
          ...profile,
          additionalExamScores: {
            ...profile.additionalExamScores,
            [additionalExamKey(acting, exam)]: 49,
          },
        },
        "paid",
      ).eligibility,
    ).toBe("ineligible");
    const other = cards.find((p) => p.slug === "spbu-53-03-03-5333")!;
    expect(matchProgram(other, profile, "paid").consideredScore).toBeNull();
  });
  it("не переносит другой профиль, изменившийся формат испытания и шкалу 500 на реставрацию", () => {
    expect(
      cards.flatMap((p) => [
        ...p.passingHistory,
        ...(p.paidPassingHistory ?? []),
      ]),
    ).toHaveLength(62);
    for (const [funding, count] of [
      ["budget", 4],
      ["paid", 9],
    ] as const) {
      const results = cards.map((p) =>
        matchProgram(p, fullProfile(p), funding),
      );
      expect(results.filter((m) => m.margin !== null)).toHaveLength(count);
      for (const slug of ["spbu-54-05-02-5367", "spbu-49-03-01-5260"]) {
        const row = cards.find((p) => p.slug === slug)!;
        expect(matchProgram(row, fullProfile(row), funding).margin).toBeNull();
      }
    }
    const restoration = cards.find((p) => p.slug === "spbu-54-03-04-5338")!;
    expect(
      matchProgram(restoration, fullProfile(restoration), "budget"),
    ).toMatchObject({ consideredScore: 400, passingScore: 304, margin: 96 });
  });
});
it("сохраняет историю журналистики без сравнения письменной работы СПбГУ с третьим ЕГЭ", () => {
  const rows = programs.filter(
    (p) => p.universitySlug === "russia-1771" && p.code === "42.03.02",
  );
  expect(rows).toHaveLength(2);
  for (const p of rows) {
    for (const funding of ["budget", "paid"] as const) {
      const result = matchProgram(
        p,
        {
          id: "test",
          name: "Тест",
          scores: Object.fromEntries(EXAM_SUBJECTS.map((s) => [s, 100])),
          individualAchievements: 0,
          foreignLanguage: "Английский",
          updatedAt: "2026-12-29T05:20:00Z",
        },
        funding,
      );
      expect(result).toMatchObject({
        consideredScore: 300,
        referenceYear: 2025,
        margin: null,
      });
      expect(result.passingScore).toBeGreaterThan(0);
    }
  }
});
