import { describe, it, expect } from "vitest";
import evidence from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-2064-admissions.json";
import { packagePrograms } from "./package-programs";
import { matchProgram } from "./matching";
import { ranepaDeadlines, ranepaLocations } from "./ranepa-2027";

describe("Подтверждённый приём 2027", () => {
  it("учитывает ЕГЭ и места КИУ без переноса архивного проходного", () => {
    const cards = packagePrograms(evidence);
    expect(cards.map((p) => [p.code, p.nextIntake?.places])).toEqual([
      ["38.03.04", 39],
      ["38.03.02", 25],
    ]);
    const profile = {
      id: "synthetic",
      name: "Тест",
      updatedAt: evidence.checkedAt,
      individualAchievements: 0,
      scores: {
        "Русский язык": 55,
        Обществознание: 70,
        Математика: 74,
        История: 86,
        Информатика: 91,
      },
    };
    for (const card of cards) {
      const program = { ...card, universityShort: evidence.sourceName };
      expect(card.nextIntake?.comparableWith).toBeUndefined();
      expect(card.paidPassingHistory).toEqual([]);
      expect(matchProgram(program, profile, "paid", 2027).consideredScore).toBe(
        card.code === "38.03.04" ? 211 : 220,
      );
      expect(
        matchProgram(program, profile, "budget", 2027).consideredScore,
      ).toBeNull();
      expect(
        matchProgram(
          program,
          { ...profile, scores: { ...profile.scores, "Русский язык": 54 } },
          "paid",
          2027,
        ).consideredScore,
      ).toBeNull();
    }
  });
  it("проверяет год и хеш источника следующего набора", () => {
    const altered = structuredClone(evidence);
    altered.programs[0].nextIntake.source.sha256 = "0".repeat(64);
    expect(() => packagePrograms(altered)).toThrow(/источник/);
  });
  it("сверяет лимит достижений с отдельным приказом нужного года", () => {
    const intake = evidence.programs[0].nextIntake;
    expect(intake.achievements.source.url).toBe(evidence.sources.kiur27.url);
    expect(intake.achievements.source.url).not.toBe(intake.source.url);
    for (const change of [
      { year: 2026 },
      { maximum: 11 },
      { maximum: -1 },
      { maximum: 9.5 },
      { status: "pending_review" },
      { source: { ...intake.achievements.source, sha256: "0".repeat(64) } },
      { source: { ...intake.achievements.source, section: " " } },
    ]) {
      const copy = structuredClone(evidence);
      Object.assign(copy.programs[0].nextIntake.achievements, change);
      expect(() => packagePrograms(copy)).toThrow();
    }
    for (const sourceYear of [2026, null, undefined]) {
      const stale = structuredClone(evidence);
      Object.assign(stale.sources.kiur27, { sourceYear });
      expect(() => packagePrograms(stale)).toThrow(/источник/);
    }
  });
  it("отделяет сроки приёма от списка мест подачи документов РАНХиГС", () => {
    expect(new Set(ranepaLocations.map((r) => r.universitySlug)).size).toBe(37);
    expect(ranepaDeadlines()).toHaveLength(2);
    expect(ranepaDeadlines({ additional: true, funding: "paid" })).toEqual([]);
    expect(ranepaDeadlines({ additional: true })[0].documents).toMatch(
      /13 августа.*16 августа.*21 августа/,
    );
  });
});
