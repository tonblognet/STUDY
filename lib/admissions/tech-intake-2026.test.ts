import { describe, expect, it } from "vitest";
import intake from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-242-admissions.json";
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
  foreignLanguage: "Английский",
};

describe("СПбГТИ (ТУ), приём 2026 года", () => {
  it("сверяет бюджет по формам и сохраняет незаполненные графы квоты", () => {
    expect(cards).toHaveLength(43);
    expect(
      cards.filter((card) => card.trust.status === "verified"),
    ).toHaveLength(38);
    for (const [form, places] of [
      ["Очная", 1087],
      ["Очно-заочная", 4],
      ["Заочная", 103],
    ] as const) {
      const byForm = cards.filter((card) => card.form === form);
      expect(
        byForm.reduce((sum, card) => sum + (card.budgetPlaces ?? 0), 0),
      ).toBe(places);
    }
    const funded = cards.filter((card) => card.budgetPlaces !== null);
    expect(funded).toHaveLength(22);
    for (const card of funded) {
      const { general, special, separate, target } = card.quotas;
      expect([general.value, special.value, separate.value]).not.toContain(
        null,
      );
      expect(
        general.value! + special.value! + separate.value! + (target.value ?? 0),
        card.slug,
      ).toBe(card.budgetPlaces);
    }
    const chemistry = cards.find((card) => card.code === "04.03.01")!;
    expect(chemistry.quotas.target.value).toBeNull();
    expect(cards.filter((card) => card.paidPlaces !== null)).toHaveLength(39);
    expect(cards.reduce((sum, card) => sum + (card.paidPlaces ?? 0), 0)).toBe(
      2038,
    );
    expect(cards.filter((card) => card.tuition !== null)).toHaveLength(42);
    for (const conflict of intake.sourceChecks.paid.conflicts) {
      const affected = cards.find((card) => card.slug === conflict.slug)!;
      expect(affected.paidPlaces).toBeNull();
      expect(affected.trust.status).toBe("pending_review");
    }
  });

  it("не разносит общий бюджет заочного машиностроения по двум договорам", () => {
    const groups = cards.filter(
      (card) => card.code.startsWith("15.") && card.form === "Заочная",
    );
    expect(
      groups.map((card) => [
        card.code,
        card.budgetPlaces,
        card.paidPlaces,
        card.tuition,
      ]),
    ).toEqual([
      ["15.00.00", 23, null, null],
      ["15.03.02", null, 50, 75000],
      ["15.03.04", null, 25, 79000],
    ]);
    expect(matchProgram(groups[0], profile, "paid").consideredScore).toBeNull();
    for (const single of groups.slice(1)) {
      expect(
        matchProgram(single, profile, "budget").consideredScore,
      ).toBeNull();
      expect(matchProgram(single, profile, "paid").consideredScore).toBe(300);
    }
  });

  it("сравнивает с 2025 годом только совпавшие группы и предметы на шкале 300", () => {
    const compared = cards.filter(
      (card) => matchProgram(card, profile, "budget").margin !== null,
    );
    expect(compared).toHaveLength(12);
    expect(intake.comparisonReview.rows).toHaveLength(compared.length);
    for (const card of compared) {
      const review = intake.comparisonReview.rows.find(
        (row) => row.slug === card.slug,
      )!;
      expect(review.subjects).toEqual(
        card.examRequirements.map((group) => group.subjects),
      );
      expect(review.form).toBe(card.form);
      expect(card.passingScoreExamScale).toBe(300);
      expect(card.quotas.general.value).toBeGreaterThan(0);
    }
    const construction = cards.filter((card) => card.code === "08.03.01");
    expect(
      construction.map((card) => matchProgram(card, profile, "budget").margin),
    ).toEqual([98, 57, null]);
    expect(
      cards.every(
        (card) => matchProgram(card, profile, "paid").margin === null,
      ),
    ).toBe(true);
    expect(
      cards.every(
        (card) =>
          matchProgram(card, profile, "budget", 2027).consideredScore === null,
      ),
    ).toBe(true);
  });

  it("отделяет архив укрупнённых групп и второй этап от основных результатов", () => {
    for (const card of cards.filter((item) => /^(09|19)\./.test(item.code))) {
      expect(card.passingHistory.some((point) => point.year === 2025)).toBe(
        false,
      );
    }
    expect(intake.additionalRows).toContainEqual(
      expect.objectContaining({
        year: 2025,
        code: "09.00.00",
        form: "Очная",
        value: 215,
        kind: "passing_score",
      }),
    );
    const chemical = cards.find(
      (card) =>
        card.code === "18.00.00" &&
        card.level === "Бакалавриат" &&
        card.form === "Очная",
    )!;
    expect(
      chemical.passingHistory.find((point) => point.year === 2023)?.value,
    ).toBe(153);
    expect(intake.additionalRows).toContainEqual(
      expect.objectContaining({
        year: 2023,
        code: "18.00.00",
        value: 176,
        stage: "2-й этап (дополнительный приём)",
      }),
    );
    expect(cards.every((card) => !card.paidPassingHistory?.length)).toBe(true);
  });

  it("применяет минимумы из правил отдельно к каждому ЕГЭ", () => {
    const ecology = cards.find((card) => card.code === "05.03.06")!;
    const scores = { "Русский язык": 87, Биология: 90 };
    expect(
      matchProgram(
        ecology,
        { ...profile, scores: { ...scores, Информатика: 99 } },
        "paid",
      ),
    ).toMatchObject({ eligibility: "unknown", consideredScore: null });
    expect(
      matchProgram(
        ecology,
        { ...profile, scores: { ...scores, Физика: 40 } },
        "paid",
      ).eligibility,
    ).toBe("ineligible");
    expect(
      matchProgram(
        ecology,
        { ...profile, scores: { ...scores, Физика: 41, Химия: 75 } },
        "paid",
      ).consideredScore,
    ).toBe(252);
  });

  it("хранит магистратуру и СПО только в справке вуза", () => {
    expect(
      cards.every((card) =>
        ["Бакалавриат", "Специалитет"].includes(card.level),
      ),
    ).toBe(true);
    const spo = intake.additionalRows.filter(
      (row) => row.year === 2026 && row.label.includes("СПО"),
    );
    expect(
      spo
        .filter((row) => row.kind === "places" && row.funding === "budget")
        .reduce((sum, row) => sum + row.value, 0),
    ).toBe(65);
    expect(spo.filter((row) => row.kind === "tuition")).toHaveLength(5);
    expect(
      spo.filter((row) => row.kind === "passing_score").map((row) => row.value),
    ).toEqual([4.86, 4.38, 4.64]);
    expect(intake.additionalRows).toContainEqual(
      expect.objectContaining({
        year: 2026,
        code: "09.04.01",
        form: "Заочная",
        value: 123,
        kind: "passing_score",
      }),
    );
  });
});
