import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import intake from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-1738-admissions.json";
import { packagePrograms } from "./package-programs";
import { EXAM_SUBJECTS } from "./constants";
import { additionalExamKey, getAdditionalExams } from "./exams";
import { matchProgram } from "./matching";

const cards = packagePrograms(intake).map((card) => ({
  ...card,
  universityShort: intake.sourceName,
}));

describe("СПбГИКиТ, приём 2026 года", () => {
  it("сверяет хеши извлечений отдельно от хешей исходных документов", () => {
    for (const source of Object.values(intake.sources)) {
      if ("extract" in source) {
        expect(
          createHash("sha256")
            .update(JSON.stringify(source.extract))
            .digest("hex"),
        ).toBe(source.sha256);
      } else {
        expect(source.hashScope).toBe("Байты исходного HTML");
      }
    }
  });

  it("разделяет профили режиссуры, формы и места для второго высшего", () => {
    expect(cards).toHaveLength(26);
    expect(
      cards.filter((card) => card.trust.status === "verified"),
    ).toHaveLength(25);
    expect(
      cards
        .filter((card) => card.code === "55.05.01")
        .map((card) => card.budgetPlaces),
    ).toEqual([7, 4, 4, 4, 3]);
    expect(cards.reduce((sum, card) => sum + (card.budgetPlaces ?? 0), 0)).toBe(
      186,
    );
    expect(
      cards
        .filter((card) => card.code === "42.03.02")
        .map((card) => [card.form, card.tuition]),
    ).toEqual([
      ["Очная", 283000],
      ["Очно-заочная", 146000],
    ]);
    expect(
      cards.find((card) => card.code === "52.03.06" && card.form === "Заочная")
        ?.paidPlaces,
    ).toBeNull();
    expect(
      cards.find((card) => card.code === "54.03.04")?.quotas.target.value,
    ).toBe(0);
  });

  it("сравнивает договор при совпадении испытаний и исключает сводный бюджет", () => {
    for (const funding of ["budget", "paid"] as const) {
      const compared = cards.filter(
        (card) =>
          matchProgram(
            card,
            {
              id: "synthetic",
              name: "Проверка",
              updatedAt: intake.checkedAt,
              foreignLanguage: "Английский",
              scores: Object.fromEntries(
                EXAM_SUBJECTS.map((subject) => [subject, 100]),
              ),
              individualAchievements: 0,
              additionalExamScores: Object.fromEntries(
                getAdditionalExams(card, funding).map((exam) => [
                  additionalExamKey(card, exam),
                  100,
                ]),
              ),
            },
            funding,
            2026,
          ).margin !== null,
      );
      expect(compared).toHaveLength(funding === "paid" ? 18 : 0);
      expect(
        compared.some((card) =>
          ["52.05.01", "54.03.04", "55.05.05"].includes(card.code),
        ),
      ).toBe(false);
    }
  });
});
