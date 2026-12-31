import { getUniversityAdapter } from "@/data-sources/universities";
import { assertOfficialSource } from "@/data-sources/core/adapter";
import { describe, expect, it } from "vitest";
import evidence from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-21-admissions.json";
import { matchProgram } from "@/lib/admissions/matching";
import { packagePrograms } from "@/lib/admissions/package-programs";

describe("Благовещенский ГПУ", () => {
  it("доверяет только проверенным страницам приёма основного домена", () => {
    const adapter = getUniversityAdapter("russia-21")!;
    const verify = (url: string) =>
      assertOfficialSource(adapter, {
        url,
        title: "ЕГЭ",
        year: 2027,
        format: "html",
        category: "programs",
      });
    expect(() => verify(evidence.sources.admission27.url)).not.toThrow();
    expect(() => verify("https://bgpu.ru/unreviewed")).toThrow();
    expect(() => verify("https://bgpu.ru.example.org/")).toThrow();
  });
  const allCards = packagePrograms(evidence).map((card) => ({
    ...card,
    universityShort: evidence.sourceName,
  }));
  const original = new Set([
    "bgpu-02-03-03-full-1",
    "bgpu-04-03-01-full-2",
    "bgpu-09-03-02-full-4",
    "bgpu-44-03-02-full-19",
    "bgpu-44-03-03-full-27",
    "bgpu-44-03-05-full-37",
    "bgpu-44-03-05-full-46",
  ]);
  const cards = allCards.filter((card) => original.has(card.slug));
  const added = allCards.filter((card) => !original.has(card.slug));
  const profile = {
    id: "synthetic",
    name: "Тест",
    updatedAt: evidence.checkedAt,
    individualAchievements: 0,
    scores: {
      "Русский язык": 63,
      Математика: 70,
      Информатика: 85,
      Биология: 79,
      Химия: 68,
      История: 71,
      Литература: 81,
    },
  };

  it("отделяет бюджетные требования 2027 года от мест и истории за 2026 год", () => {
    expect(cards).toHaveLength(7);
    expect(cards.reduce((n, c) => n + (c.quotas.general.value ?? 0), 0)).toBe(
      99,
    );
    for (const card of cards) {
      expect(card.nextIntake?.places).toBeUndefined();
      expect(card.nextIntake?.comparableWith).toBeUndefined();
      const budget = matchProgram(card, profile, "budget", 2027);
      expect(budget.consideredScore).toBeGreaterThan(0);
      expect(budget.margin).toBeNull();
      expect(
        matchProgram(card, profile, "paid", 2027).consideredScore,
      ).toBeNull();
    }
  });

  it("показывает проходной 2026 только при совпадении сводки и общих мест в приказах", () => {
    const scores = new Map([
      ["bgpu-02-03-03-full-1", 161],
      ["bgpu-04-03-01-full-2", 171],
      ["bgpu-09-03-02-full-4", 179],
      ["bgpu-44-03-02-full-19", 169],
      ["bgpu-44-03-03-full-27", 167],
      ["bgpu-44-03-05-full-37", 150],
    ]);
    for (const card of cards) {
      const results = card.passingHistory.filter(
        (point) =>
          point.year === 2026 &&
          point.status === "verified" &&
          point.value !== null,
      );
      if (card.slug === "bgpu-44-03-05-full-46") {
        expect(results).toHaveLength(0);
      } else {
        expect(results).toHaveLength(1);
        expect(results[0]).toMatchObject({
          value: scores.get(card.slug),
          sourceUrl: evidence.sources.history.url,
          examScale: 300,
        });
      }
      expect(
        card.passingHistory.some(
          (point) => point.year === 2025 && point.status === "verified",
        ),
      ).toBe(false);
      expect(matchProgram(card, profile, "budget", 2026).margin).toBeNull();
    }
  });

  it("принимает литературу вместо обществознания на двух профилях истории только в 2027 году", () => {
    const history = cards.filter((card) => card.code === "44.03.05");
    expect(history).toHaveLength(2);
    for (const card of history) {
      expect(
        matchProgram(card, profile, "budget", 2026).consideredScore,
      ).toBeNull();
      expect(matchProgram(card, profile, "budget", 2027).consideredScore).toBe(
        215,
      );
    }
  });

  it("различает заочную форму, сроки и финансирование при подаче по ЕГЭ", () => {
    expect(added).toHaveLength(12);
    expect(added.filter((card) => card.form === "Заочная")).toHaveLength(9);
    expect(
      added.filter((card) => card.nextIntake?.funding === "paid"),
    ).toHaveLength(4);
    const applicant = {
      ...profile,
      scores: { ...profile.scores, Обществознание: 74, География: 72 },
    };
    for (const card of added) {
      const funding = card.nextIntake!.funding;
      const other = funding === "budget" ? "paid" : "budget";
      expect(card.nextIntake).toMatchObject({
        applicationsOpen: "2027-06-20",
        applicationsClose: funding === "budget" ? "2027-07-25" : "2027-08-21",
        source: {
          sha256: evidence.sources.admission27.sha256,
          checkedAt: evidence.sources.admission27.retrievedAt,
        },
      });
      expect(card.nextIntake?.places).toBeUndefined();
      expect(card.nextIntake?.comparableWith).toBeUndefined();
      const result = matchProgram(card, applicant, funding, 2027);
      expect(result.consideredScore, card.slug).toBeGreaterThan(0);
      expect(result.margin).toBeNull();
      expect(
        matchProgram(card, applicant, other, 2027).consideredScore,
      ).toBeNull();
      if (card.form === "Заочная") {
        expect(card.passingHistory.some((point) => point.value !== null)).toBe(
          false,
        );
      }
    }
  });

  it("меняет предметы по году, сохраняя различия между бюджетом и договором", () => {
    const math = added.find((card) => card.title === "Математика")!;
    const biology = added.find((card) => card.title === "Биология")!;
    expect(
      matchProgram(math, profile, "budget", 2026).consideredScore,
    ).toBeNull();
    expect(matchProgram(math, profile, "budget", 2027).consideredScore).toBe(
      218,
    );
    expect(
      matchProgram(biology, profile, "paid", 2026).consideredScore,
    ).toBeNull();
    expect(matchProgram(biology, profile, "paid", 2027).consideredScore).toBe(
      210,
    );
    const borderline = { ...profile, scores: { ...profile.scores, Химия: 38 } };
    expect(
      matchProgram(biology, borderline, "paid", 2027).consideredScore,
    ).toBeNull();
  });

  it("сверяет очные проходные по сводке и общим местам отдельно от истории заочной формы", () => {
    const fullTime = added.filter((card) => card.form === "Очная");
    const scores = Object.fromEntries(
      fullTime.map((card) => [
        card.slug,
        card.passingHistory.find(
          (point) => point.year === 2026 && point.status === "verified",
        )?.value,
      ]),
    );
    expect(scores).toEqual({
      "bgpu-44-03-03-full-25": 160,
      "bgpu-44-03-05-full-38": 164,
      "bgpu-44-03-05-full-40": 128,
    });
  });
});
