import { describe, expect, it } from "vitest";
import intake from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-1714-admissions.json";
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

describe("СПбГУВМ, приём 2026 года", () => {
  it("разделяет места и квоты по формам обучения и сверяет общий итог высшего образования", () => {
    expect(cards).toHaveLength(7);
    expect(cards.filter((c) => c.trust.status === "verified")).toHaveLength(6);
    for (const card of cards.filter((c) => c.budgetPlaces !== null)) {
      const { general, special, separate, target } = card.quotas;
      expect(general.value).toBeGreaterThan(0);
      expect(
        general.value! + special.value! + separate.value! + (target.value ?? 0),
      ).toBe(card.budgetPlaces);
    }
    const supplemental = intake.additionalRows.filter(
      (r) =>
        r.sourceId === "vplan" && r.kind === "places" && r.competition === null,
    );
    expect(
      cards.reduce((n, c) => n + (c.budgetPlaces ?? 0), 0) +
        supplemental
          .filter((r) => r.funding === "budget")
          .reduce((n, r) => n + r.value, 0),
    ).toBe(560);
    expect(
      cards.reduce((n, c) => n + (c.paidPlaces ?? 0), 0) +
        supplemental
          .filter((r) => r.funding === "paid")
          .reduce((n, r) => n + r.value, 0),
    ).toBe(1040);
    expect(
      cards.find((c) => c.code === "06.03.01")!.quotas.target.value,
    ).toBeNull();
  });
  it("не склеивает два очных договора и отделяет иностранный тариф", () => {
    const vet = cards.find((c) => c.code === "36.05.01" && c.form === "Очная")!;
    expect(vet.trust.status).toBe("pending_review");
    expect(vet.paidPlaces).toBeNull();
    expect(vet.budgetPlaces).toBe(386);
    expect(vet.tuition).toBe(300000);
    expect(
      intake.additionalRows
        .filter(
          (r) =>
            r.sourceId === "vplan" &&
            r.code === vet.code &&
            r.form === vet.form &&
            r.funding === "paid",
        )
        .map((r) => r.value),
    ).toEqual([300, 200]);
    expect(
      intake.additionalRows.find(
        (r) =>
          r.sourceId === "vprice" && r.competition === "иностранные граждане",
      )?.value,
    ).toBe(450000);
  });
  it("сверяет суммы с прошлогодним бюджетом, а результаты 2026 оставляет в истории", () => {
    const compared = cards.filter(
      (c) => matchProgram(c, profile, "budget", 2026).margin !== null,
    );
    expect(compared).toHaveLength(6);
    expect(
      compared.map((c) => [
        c.code,
        c.form,
        matchProgram(c, profile, "budget", 2026).margin,
        c.passingHistory.find((p) => p.year === 2026)?.value,
      ]),
    ).toEqual([
      ["06.03.01", "Очная", 82, 230],
      ["35.03.08", "Очная", 111, 197],
      ["36.03.01", "Очная", 101, 211],
      ["36.03.01", "Заочная", 97, 214],
      ["36.05.01", "Очная", 80, 229],
      ["36.05.01", "Очно-заочная", 93, 223],
    ]);
    const review = intake.sourceChecks.comparisonReview;
    for (const c of compared) {
      expect(review.rows.find((row) => row.slug === c.slug)).toMatchObject({
        code: c.code,
        form: c.form,
        stage: null,
        year: 2025,
      });
      expect(c.examRequirements.map((e) => e.subjects)).toEqual(
        review.subjects,
      );
      expect(c.passingScoreExamScale).toBe(300);
    }
    expect(
      cards.every(
        (c) => matchProgram(c, profile, "paid", 2026).margin === null,
      ),
    ).toBe(true);
    expect(
      cards.every(
        (c) =>
          matchProgram(c, profile, "budget", 2027).consideredScore === null,
      ),
    ).toBe(true);
  });
  it("различает математику и химию и учитывает только допущенный предмет по выбору", () => {
    const vet = cards.find(
      (c) => c.code === "36.05.01" && c.form === "Очно-заочная",
    )!;
    const scores = {
      Биология: 90,
      "Русский язык": 90,
      Математика: 27,
      Химия: 35,
    };
    expect(
      matchProgram(vet, { ...profile, scores }, "budget", 2026).margin,
    ).toBe(0);
    expect(
      matchProgram(
        vet,
        { ...profile, scores: { ...scores, Математика: 26 } },
        "budget",
        2026,
      ).consideredScore,
    ).toBeNull();
    expect(
      matchProgram(
        vet,
        { ...profile, scores: { ...scores, Химия: 36 } },
        "paid",
        2026,
      ).consideredScore,
    ).toBe(216);
  });
  it("отделяет заочную ветеринарию после СПО от подбора после школы", () => {
    expect(
      cards.some((c) => c.code === "36.05.01" && c.form === "Заочная"),
    ).toBe(false);
    expect(intake.sourceChecks.limited.requires).toBe("36.02.01");
    expect(
      intake.additionalRows.find(
        (r) =>
          r.sourceId === "vp" &&
          r.year === 2026 &&
          r.code === "36.05.01" &&
          r.form === "Заочная",
      )?.value,
    ).toBe(269);
    expect(
      intake.additionalRows
        .filter((r) => r.code === "36.02.01")
        .map((r) => [r.kind, r.value]),
    ).toEqual([
      ["places", 50],
      ["tuition", 250000],
    ]);
  });
  it("сохраняет отсутствие бюджетного набора и цену по форме", () => {
    const vet = cards.find(
      (c) => c.code === "36.03.01" && c.form === "Очно-заочная",
    )!;
    expect(vet.budgetPlaces).toBeNull();
    expect(vet.paidPlaces).toBe(20);
    expect(vet.tuition).toBe(185000);
    expect(vet.passingHistory).toHaveLength(0);
    expect(
      matchProgram(vet, profile, "budget", 2026).consideredScore,
    ).toBeNull();
    expect(matchProgram(vet, profile, "paid", 2026).consideredScore).toBe(300);
  });
});
