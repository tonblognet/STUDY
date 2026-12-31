import { describe, expect, it } from "vitest";
import intake from "@/data-sources/release/2026-12/evidence/2026-12-31-russia-170-admissions.json";
import { EXAM_SUBJECTS } from "./constants";
import { additionalExamKey } from "./exams";
import { matchProgram, noGeneralCompetition } from "./matching";
import { packagePrograms } from "./package-programs";

const cards = packagePrograms(intake).map((program) => ({
  ...program,
  universityShort: intake.sourceName,
}));

function profile(card: (typeof cards)[number]) {
  return {
    id: "synthetic",
    name: "Проверка",
    updatedAt: intake.checkedAt,
    scores: Object.fromEntries(EXAM_SUBJECTS.map((subject) => [subject, 100])),
    foreignLanguage: "Английский",
    individualAchievements: 0,
    additionalExamScores: Object.fromEntries(
      (card.additionalExams ?? []).map((exam) => [
        additionalExamKey(card, exam),
        100,
      ]),
    ),
  };
}

describe("ННГУ, очный приём в Нижнем Новгороде", () => {
  it("отделяет филиалы, квоты и наборы с разными профилями", () => {
    expect(cards).toHaveLength(66);
    expect(cards.every((card) => card.campus === "Нижний Новгород")).toBe(true);
    expect(cards.reduce((sum, card) => sum + card.budgetPlaces!, 0)).toBe(2020);
    expect(cards.filter((card) => card.paidPlaces !== null)).toHaveLength(62);
    expect(cards.reduce((sum, card) => sum + (card.paidPlaces ?? 0), 0)).toBe(
      1647,
    );
    expect(
      cards
        .filter((card) => card.code === "02.03.02")
        .map((card) => [
          card.budgetPlaces,
          card.paidPlaces,
          card.tuition,
          card.passingHistory[0].value,
        ]),
    ).toEqual([
      [25, 5, 260000, 244],
      [25, 5, 600000, 271],
      [49, 10, 260000, 256],
    ]);
    const quota = cards.find((card) => card.code === "38.05.01")!;
    expect(quota.budgetPlaces).toBe(7);
    expect(noGeneralCompetition(quota, 2026)).toBe(true);
    expect(quota.passingHistory).toHaveLength(0);
    expect(cards.find((card) => card.code === "38.03.01")).toMatchObject({
      paidPlaces: null,
      tuition: null,
    });
  });
  it("соблюдает минимумы по выбору и отдельное испытание по физподготовке", () => {
    const biology = cards.find((card) => card.code === "06.03.01")!;
    const scores = {
      Биология: 90,
      "Русский язык": 80,
      Физика: 40,
      Информатика: 100,
    };
    for (const funding of ["budget", "paid"] as const) {
      expect(
        matchProgram(biology, { ...profile(biology), scores }, funding, 2026)
          .consideredScore,
      ).toBeNull();
      expect(
        matchProgram(
          biology,
          { ...profile(biology), scores: { ...scores, Физика: 41 } },
          funding,
          2026,
        ).consideredScore,
      ).toBe(211);
      const sport = cards.find((card) => card.code === "49.03.01")!;
      const key = additionalExamKey(sport, sport.additionalExams![0]);
      for (const score of [29, 30]) {
        const result = matchProgram(
          sport,
          { ...profile(sport), additionalExamScores: { [key]: score } },
          funding,
          2026,
        );
        expect(result.consideredScore).toBe(score === 29 ? null : 230);
      }
    }
  });
  it("не приравнивает архив 2025 без категории к общим местам и анонс 2027 к правилам", () => {
    expect(intake.sourceChecks.archive2025).toHaveLength(62);
    expect(cards.flatMap((card) => card.passingHistory)).toHaveLength(63);
    expect(
      cards.every((card) =>
        card.passingHistory.every((point) => point.year === 2026),
      ),
    ).toBe(true);
    expect(
      cards
        .filter((card) => card.trust.status === "pending_review")
        .map((card) => card.code),
    ).toEqual(["15.03.03"]);
    for (const [funding, count] of [
      ["budget", 65],
      ["paid", 61],
    ] as const) {
      const results = cards.map((card) =>
        matchProgram(card, profile(card), funding, 2026),
      );
      expect(results.filter((row) => row.consideredScore === 300)).toHaveLength(
        count,
      );
      expect(results.every((row) => row.margin === null)).toBe(true);
      expect(
        cards.every(
          (card) =>
            matchProgram(card, profile(card), funding, 2027).consideredScore ===
            null,
        ),
      ).toBe(true);
    }
  });
});
