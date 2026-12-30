import { describe, expect, it } from "vitest";
import intake from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-1794-admissions.json";
import { EXAM_SUBJECTS } from "./constants";
import { additionalExamKey, getAdditionalExams } from "./exams";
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
function withDvi(
  c: (typeof cards)[number],
  funding: "paid" | "budget",
  marks: number[],
) {
  return {
    ...profile,
    additionalExamScores: Object.fromEntries(
      getAdditionalExams(c, funding).map((e, i) => [
        additionalExamKey(c, e),
        marks[i],
      ]),
    ),
  };
}
describe("Ростовская консерватория, приём 2026 года", () => {
  it("оставляет профили без основных мест в справочных сведениях", () => {
    const rows = intake.sourceChecks.groups.rows;
    expect(rows).toHaveLength(29);
    expect(cards).toHaveLength(20);
    expect(
      cards.every((c) => c.form === "Очная" && c.trust.status === "verified"),
    ).toBe(true);
    expect(cards.map((c) => c.slug)).toEqual(
      rows.filter((r) => r.general > 0).map((r) => r.slug),
    );
    expect(rows.reduce((n, r) => n + r.budget, 0)).toBe(103);
    expect(cards.reduce((n, c) => n + (c.budgetPlaces ?? 0), 0)).toBe(89);
    expect(cards.reduce((n, c) => n + (c.quotas.general.value ?? 0), 0)).toBe(
      56,
    );
    expect(
      cards.find((c) => c.title === "Инструменты эстрадного оркестра")?.quotas
        .target.value,
    ).toBeNull();
    expect(
      cards.find(
        (c) =>
          c.code === "53.03.02" &&
          c.title === "Оркестровые струнные инструменты",
      )?.quotas.target.value,
    ).toBe(0);
  });
  it("сверяет каждую квоту, гражданство и форму оплаты с нужной графой", () => {
    for (const c of cards) {
      const r = intake.sourceChecks.groups.rows.find(
        (row) => row.slug === c.slug,
      )!;
      expect([
        c.budgetPlaces,
        c.quotas.general.value,
        c.quotas.separate.value,
        c.quotas.special.value,
        c.quotas.target.value,
      ]).toEqual([r.budget, r.general, r.separate, r.special, r.target]);
      expect(c.paidPlaces).toBe(r.paidRussian);
      expect(c.tuition).toBe(r.paidRussian > 0 ? 300700 : null);
    }
    expect(cards.reduce((n, c) => n + (c.paidPlaces ?? 0), 0)).toBe(8);
    expect(cards.find((c) => c.code === "55.05.04")?.paidPlaces).toBe(1);
    expect(
      intake.additionalRows.find(
        (r) =>
          r.code === "55.05.04" &&
          r.competition === "иностранные граждане" &&
          r.kind === "places",
      )?.value,
    ).toBe(5);
  });
  it("применяет каждое из трёх ДВИ и порог по литературе", () => {
    const c = cards.find((c) => c.code === "53.03.01")!;
    const marks = withDvi(c, "budget", [50, 40, 50]);
    expect(matchProgram(c, marks, "budget", 2026).consideredScore).toBe(340);
    for (const scores of [
      [49, 40, 50],
      [50, 39, 50],
      [50, 40, 49],
    ])
      expect(
        matchProgram(c, withDvi(c, "budget", scores), "budget", 2026)
          .consideredScore,
      ).toBeNull();
    expect(matchProgram(c, profile, "budget", 2026).consideredScore).toBeNull();
    expect(
      matchProgram(
        c,
        { ...marks, scores: { ...profile.scores, Литература: 39 } },
        "budget",
        2026,
      ).consideredScore,
    ).toBeNull();
  });
  it("для продюсеров учитывает один коллоквиум", () => {
    const c = cards.find((c) => c.code === "55.05.04")!;
    for (const funding of ["budget", "paid"] as const) {
      expect(getAdditionalExams(c, funding)).toHaveLength(1);
      expect(
        matchProgram(c, withDvi(c, funding, [50]), funding, 2026)
          .consideredScore,
      ).toBe(250);
      expect(
        matchProgram(c, withDvi(c, funding, [49]), funding, 2026)
          .consideredScore,
      ).toBeNull();
    }
  });
  it("считает суммы без сравнения и без переноса условий на 2027 год", () => {
    for (const [funding, count] of [
      ["budget", 20],
      ["paid", 6],
    ] as const) {
      const matches = cards.map((c) =>
        matchProgram(c, withDvi(c, funding, [100, 100, 100]), funding, 2026),
      );
      expect(matches.filter((r) => r.consideredScore !== null)).toHaveLength(
        count,
      );
      expect(matches.every((r) => r.margin === null)).toBe(true);
      for (const c of cards)
        expect(
          matchProgram(c, withDvi(c, funding, [100, 100, 100]), funding, 2027)
            .consideredScore,
        ).toBeNull();
    }
  });
});
