import { describe, expect, it } from "vitest";
import intake from "@/data-sources/release/2026-12/evidence/2026-12-31-russia-167-admissions.json";
import { EXAM_SUBJECTS } from "./constants";
import { matchProgram, noGeneralCompetition } from "./matching";
import { packagePrograms } from "./package-programs";
const cards = packagePrograms(intake).map((program) => ({
  ...program,
  universityShort: intake.sourceName,
}));
const profile = {
  id: "synthetic",
  name: "Проверка",
  updatedAt: intake.checkedAt,
  foreignLanguage: "Английский",
  individualAchievements: 0,
  scores: Object.fromEntries(EXAM_SUBJECTS.map((subject) => [subject, 100])),
};

describe("НГЛУ, основной приём 2026 года", () => {
  it("разделяет три платных конкурса и сохраняет места по формам и профилям", () => {
    expect(cards).toHaveLength(29);
    expect(cards.reduce((sum, c) => sum + c.budgetPlaces!, 0)).toBe(294);
    expect(
      cards.reduce((sum, c) => sum + (c.quotas.general.value ?? 0), 0),
    ).toBe(171);
    expect(cards.reduce((sum, c) => sum + c.paidPlaces!, 0)).toBe(392);
    expect(
      intake.sourceChecks.programs.reduce((sum, c) => sum + c.paidSpo, 0),
    ).toBe(44);
    expect(
      intake.sourceChecks.programs.reduce((sum, c) => sum + c.paidForeign, 0),
    ).toBe(19);
    expect(
      cards
        .filter((c) => c.code === "43.03.02")
        .map((c) => [c.form, c.paidPlaces, c.tuition]),
    ).toEqual([
      ["Очная", 18, 255000],
      ["Очная", 22, 265000],
      ["Очная", 20, 265000],
      ["Заочная", 20, 140000],
    ]);
    expect(
      cards
        .filter((c) => c.code === "44.03.01")
        .map((c) => [
          c.form,
          c.budgetPlaces,
          c.tuition,
          noGeneralCompetition(c, 2026),
        ]),
    ).toEqual([
      ["Очная", 60, 240000, true],
      ["Очно-заочная", 20, 140000, false],
    ]);
    expect(cards.filter((c) => c.code === "42.03.01")).toHaveLength(1);
  });
  it("отделяет архив и результаты выпускников СПО от расчёта по ЕГЭ", () => {
    expect(
      intake.sourceChecks.archive
        .filter((r) => r.paidSpo !== null)
        .map((r) => [r.year, r.paid, r.paidSpo]),
    ).toEqual([
      [2025, null, 65],
      [2026, 139, 75],
      [2026, 144, 80],
      [2026, 139, 80],
      [2026, 159, 90],
    ]);
    for (const [funding, count] of [
      ["budget", 20],
      ["paid", 29],
    ] as const) {
      const results = cards.map((c) => matchProgram(c, profile, funding, 2026));
      expect(results.filter((x) => x.consideredScore === 300)).toHaveLength(
        count,
      );
      expect(results.every((x) => x.margin === null)).toBe(true);
      expect(
        cards.every(
          (c) =>
            matchProgram(c, profile, funding, 2027).consideredScore === null,
        ),
      ).toBe(true);
    }
  });
});
