import { describe, expect, it } from "vitest";
import intake from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-232-admissions.json";
import { packagePrograms } from "./package-programs";
import { matchProgram } from "./matching";

const cards = packagePrograms(intake).map((card) => ({
  ...card,
  universityShort: intake.sourceName,
}));

describe("СПбГЛТУ, приём 2026 года", () => {
  it("различает неизвестный бюджет, явный ноль и места в составе КЦП", () => {
    expect(cards).toHaveLength(65);
    expect(cards.filter((card) => card.budgetPlaces === null)).toHaveLength(7);
    expect(cards.filter((card) => card.budgetPlaces === 0)).toHaveLength(19);
    const funded = cards.filter((card) => (card.budgetPlaces ?? 0) > 0);
    expect(funded).toHaveLength(39);
    expect(funded.reduce((sum, card) => sum + card.budgetPlaces!, 0)).toBe(
      1018,
    );
    expect(cards.every((card) => (card.paidPlaces ?? 0) > 0)).toBe(true);
    expect(cards.reduce((sum, card) => sum + card.paidPlaces!, 0)).toBe(1429);
    for (const card of funded) {
      const { general, special, separate, target } = card.quotas;
      expect([
        general.value,
        special.value,
        separate.value,
        target.value,
      ]).not.toContain(null);
      expect(
        general.value! + special.value! + separate.value! + target.value!,
        card.slug,
      ).toBe(card.budgetPlaces);
    }
  });

  it("оставляет годовую цену только у заочной формы и хранит семестровые тарифы отдельно", () => {
    const annual = cards.filter((card) => card.tuition !== null);
    expect(annual).toHaveLength(25);
    expect(annual.every((card) => card.form === "Заочная")).toBe(true);
    const semester = intake.additionalRows.filter(
      (row) => row.kind === "tuition",
    );
    expect(semester).toHaveLength(40);
    for (const row of semester) {
      expect(row).toMatchObject({ period: "semester" });
      const card = cards.find(
        (item) =>
          item.code === row.code &&
          item.title === row.label &&
          item.form === row.form,
      );
      expect(card?.tuition).toBeNull();
    }
    expect(annual.find((card) => card.code === "18.03.02")?.tuition).toBe(
      70800,
    );
    expect(semester.find((row) => row.code === "18.03.02")).toMatchObject({
      form: "Очная",
      value: 158300,
    });
  });

  it("оставляет спорный проходной и архивные направления вне карточек других конкурсов", () => {
    const cadastral = cards.filter((card) => card.code === "21.03.02");
    expect(cadastral).toHaveLength(2);
    expect(
      cadastral.map((card) => [
        card.form,
        card.paidPassingHistory?.find((point) => point.year === 2026)?.value,
      ]),
    ).toEqual([
      ["Очная", 162],
      ["Заочная", 134],
    ]);
    expect(intake.additionalRows).toContainEqual(
      expect.objectContaining({
        year: 2026,
        kind: "passing_score",
        funding: "paid",
        code: "21.03.02",
        form: "Очно-заочная",
        value: 132,
      }),
    );
    expect(cards.some((card) => card.code === "38.03.01")).toBe(false);
    expect(
      intake.additionalRows.filter(
        (row) => row.year === 2025 && row.code === "38.03.01",
      ),
    ).toHaveLength(3);
  });

  it("считает сумму по испытаниям 2026 года без сравнения с непроверенной шкалой 2025 года", () => {
    const card = cards.find(
      (item) => item.code === "13.03.01" && item.form === "Очная",
    )!;
    const profile = {
      id: "synthetic",
      name: "Проверка",
      updatedAt: intake.checkedAt,
      scores: {
        Физика: 90,
        Математика: 84,
        Информатика: 73,
        "Русский язык": 82,
      },
      individualAchievements: 0,
    };
    for (const funding of ["budget", "paid"] as const) {
      const result = matchProgram(card, profile, funding, 2026);
      expect(result).toMatchObject({
        consideredScore: 256,
        referenceYear: 2025,
        passingScore: funding === "budget" ? 148 : 144,
        margin: null,
      });
      expect(result.comparisonMissing).toContainEqual(
        expect.stringMatching(/шкала/),
      );
      expect(
        matchProgram(card, profile, funding, 2027).consideredScore,
      ).toBeNull();
    }
  });
});
