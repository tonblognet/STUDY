import { describe, expect, it } from "vitest";
import moscow from "@/data-sources/release/2026-12/evidence/2026-12-29-bmstu-admissions.json";
import kaluga from "@/data-sources/release/2026-12/evidence/2026-12-29-russia-10000479-admissions.json";
import mytishchi from "@/data-sources/release/2026-12/evidence/2026-12-29-russia-14014199-admissions.json";
import { packagePrograms } from "./package-programs";
import { matchProgram } from "./matching";
import { EXAM_SUBJECTS } from "./constants";
import { additionalExamKey } from "./exams";

describe("МГТУ имени Баумана, набор 2026 года", () => {
  const cards = [moscow, kaluga, mytishchi].flatMap(packagePrograms);
  it("применяет единые минимумы приложения 1 на договоре во всех трёх кампусах", () => {
    expect(cards).toHaveLength(88);
    for (const row of cards) {
      const card = { ...row, universityShort: "МГТУ им. Баумана" };
      const inputs = {
        id: "synthetic",
        name: "Проверка",
        updatedAt: "2026-12-30T00:00:00Z",
        individualAchievements: 0,
        foreignLanguage: "Английский",
        scores: Object.fromEntries(EXAM_SUBJECTS.map((s) => [s, 100])),
        additionalExamScores: Object.fromEntries(
          (card.additionalExams ?? []).map((e) => [
            additionalExamKey(card, e),
            e.maximum.value!,
          ]),
        ),
      };
      const result = matchProgram(card, inputs, "paid", 2026);
      expect(result.consideredScore, card.slug).not.toBeNull();
      expect(result.margin, card.slug).toBeNull();
      if (card.slug === "bmstu-38-03-01") {
        expect(result.consideredScore).toBe(300);
        expect(
          matchProgram(card, inputs, "budget", 2026).consideredScore,
        ).toBeNull();
      }
    }
  });
  it("подтверждает уровень каждой программы БВО и сохраняет раздельные планы", () => {
    expect(
      cards.filter((row) => row.level === "Базовое высшее образование"),
    ).toHaveLength(70);
    for (const pack of [moscow, kaluga, mytishchi]) {
      for (const row of pack.programs) {
        if (row.level === "Базовое высшее образование") {
          expect(row.levelReview).toBeDefined();
          expect(pack.sources).toHaveProperty(row.levelReview!.source);
        }
        expect(
          pack.additionalRows.some(
            (fact) =>
              fact.kind === "places" &&
              fact.section === row.budgetPlaces.locator,
          ),
        ).toBe(false);
      }
    }
    const energy = cards.filter((row) => row.code === "13.03.03");
    expect(
      energy.map((row) => [
        row.campus,
        row.faculty,
        row.tuition,
        row.budgetPlaces,
        row.paidPlaces,
        row.passingHistory.find((p) => p.year === 2026)?.value,
      ]),
    ).toEqual([
      ["Москва", "Кафедра Э2", 529000, 25, 3, 277],
      ["Москва", "Кафедра Э10", 529000, 43, 17, 267],
      ["Калуга", "Кафедра МК3", 209000, 19, 10, 216],
    ]);
  });
  it("различает обязательный английский и выбор предмета на договоре", () => {
    const economics = cards.find((x) => x.slug === "bmstu-38-03-01")!;
    expect(economics.budgetPlaces).toBe(0);
    expect(economics.paidPlaces).toBe(75);
    expect(economics.examRequirements[1]).toMatchObject({
      subjects: ["Обществознание", "Иностранный язык"],
      foreignLanguages: ["Английский"],
    });
    const linguistics = cards.find((x) => x.slug === "bmstu-45-03-02")!;
    expect(linguistics.examRequirements[0]).toMatchObject({
      subjects: ["Иностранный язык"],
      foreignLanguages: ["Английский"],
    });
  });
  it("отделяет архив Калуги от московских результатов и не переносит план на филиал", () => {
    const branch = cards.find((x) => x.slug === "russia-10000479-09-03-02")!;
    expect(branch.passingHistory.map((p) => [p.year, p.value])).toEqual([
      [2024, 228],
      [2025, 238],
      [2026, 238],
    ]);
    expect(branch.paidPassingHistory).toEqual([]);
    expect(
      cards.find((x) => x.slug === "russia-14014199-15-03-04"),
    ).toMatchObject({
      tuition: 295000,
      budgetPlaces: 0,
      paidPlaces: 30,
    });
    const sm10 = moscow.additionalRows.filter((r) =>
      r.label.includes("СМ10 г. Мытищи"),
    );
    expect(sm10.map((r) => r.campus)).toEqual(["Мытищи", "Мытищи"]);
  });
});
