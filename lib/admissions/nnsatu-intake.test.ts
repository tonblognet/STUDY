import { describe, expect, it } from "vitest";
import intake from "@/data-sources/release/2026-12/evidence/2026-12-31-russia-1778-admissions.json";
import { EXAM_SUBJECTS } from "./constants";
import { matchProgram } from "./matching";
import { packagePrograms } from "./package-programs";

const cards = packagePrograms(intake).map((program) => ({
  ...program,
  universityShort: intake.sourceName,
}));

const profile = {
  id: "synthetic",
  name: "Проверка",
  updatedAt: intake.checkedAt,
  scores: Object.fromEntries(EXAM_SUBJECTS.map((subject) => [subject, 100])),
  individualAchievements: 0,
};

describe("Нижегородский ГАТУ, приём 2026 года", () => {
  it("сверяет суммы по формам и не дублирует строку направления с двумя профилями", () => {
    expect(cards).toHaveLength(16);
    expect(cards.filter((card) => card.form === "Очная")).toHaveLength(10);
    expect(cards.reduce((sum, card) => sum + card.budgetPlaces!, 0)).toBe(233);
    expect(cards.reduce((sum, card) => sum + card.paidPlaces!, 0)).toBe(265);
    for (const card of cards) {
      expect(
        Object.values(card.quotas).reduce(
          (sum, quota) => sum + quota.value!,
          0,
        ),
      ).toBe(card.budgetPlaces);
      expect(card.tuition).toBeNull();
    }
    expect(
      cards
        .filter((card) => card.code === "35.03.03")
        .map((card) => [
          card.form,
          card.budgetPlaces,
          card.quotas.general.value,
          card.paidPlaces,
        ]),
    ).toEqual([
      ["Очная", 15, 11, 5],
      ["Очная", 20, 16, 5],
    ]);
    expect(
      cards.some(
        (card) => card.code === "36.05.01" || card.code === "35.03.06",
      ),
    ).toBe(false);
  });
  it("учитывает продолжение таблицы ЕГЭ и явное отсутствие платных мест", () => {
    const card = cards.find((row) => row.code === "35.03.08")!;
    const applicant = {
      ...profile,
      scores: { Биология: 78, "Русский язык": 65, Физика: 41 },
    };
    expect(matchProgram(card, applicant, "budget", 2026).consideredScore).toBe(
      184,
    );
    expect(
      matchProgram(card, applicant, "paid", 2026).consideredScore,
    ).toBeNull();
    for (const [funding, count] of [
      ["budget", 11],
      ["paid", 15],
    ] as const) {
      const results = cards.map((row) =>
        matchProgram(row, profile, funding, 2026),
      );
      expect(
        results.filter((result) => result.consideredScore === 300),
      ).toHaveLength(count);
      expect(results.every((result) => result.margin === null)).toBe(true);
      expect(
        cards.every(
          (row) =>
            matchProgram(row, profile, funding, 2027).consideredScore === null,
        ),
      ).toBe(true);
    }
  });
});
