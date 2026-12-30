import { describe, expect, it } from "vitest";
import intake from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-243-admissions.json";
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

describe("ГУАП, Санкт-Петербург, приём 2026 года", () => {
  it("сверяет формы и оставляет целевой набор вне общего конкурса", () => {
    expect(cards).toHaveLength(83);
    expect(
      cards
        .filter((c) => c.trust.status === "pending_review")
        .map((c) => c.code),
    ).toEqual(["11.03.02", "11.03.03", "12.03.04"]);
    for (const [form, b, p] of [
      ["Очная", 1585, 878],
      ["Очно-заочная", 90, 361],
      ["Заочная", 175, 490],
    ] as const) {
      const rows = cards.filter((c) => c.form === form);
      expect(rows.reduce((sum, c) => sum + (c.budgetPlaces ?? 0), 0)).toBe(b);
      expect(rows.reduce((sum, c) => sum + (c.paidPlaces ?? 0), 0)).toBe(p);
    }
    expect(cards.some((c) => c.code === "25.05.02")).toBe(false);
    expect(
      intake.additionalRows.find(
        (r) => r.code === "25.05.02" && r.competition === "целевая квота",
      )?.value,
    ).toBe(20);
  });
  it("не разносит один набор по нескольким программам и не смешивает конкурсы", () => {
    const groups = cards.filter(
      (c) => c.form === "Очная" && c.code === "09.03.01",
    );
    expect(
      groups.map((c) => [c.budgetPlaces, c.paidPlaces, c.quotas.target.value]),
    ).toEqual([
      [75, 15, null],
      [60, 0, 3],
      [0, 15, null],
    ]);
    expect(
      cards
        .filter((c) => c.code === "09.05.01")
        .map((c) => [c.budgetPlaces, c.paidPlaces]),
    ).toEqual([
      [78, 0],
      [0, 8],
    ]);
  });
  it("отличает минимумы бюджета и договора и применяет порог конкретного предмета", () => {
    const card = cards.find((c) => c.code === "01.03.02")!;
    const scores = { Математика: 64, "Русский язык": 54, Информатика: 61 };
    expect(
      matchProgram(card, { ...profile, scores }, "budget", 2026)
        .consideredScore,
    ).toBeNull();
    expect(
      matchProgram(card, { ...profile, scores }, "paid", 2026).consideredScore,
    ).toBe(179);
    expect(
      matchProgram(
        card,
        { ...profile, scores: { ...scores, Физика: 56 } },
        "budget",
        2026,
      ).consideredScore,
    ).toBe(174);
    expect(intake.sourceChecks.admissions.codesWithSeparateMinima).toHaveLength(
      8,
    );
  });
  it("принимает только три языка ЕГЭ и не переносит требования на 2027 год", () => {
    const card = cards.find((c) => c.code === "45.03.02")!;
    for (const foreignLanguage of ["Английский", "Немецкий", "Французский"])
      expect(
        matchProgram(card, { ...profile, foreignLanguage }, "paid", 2026)
          .consideredScore,
      ).toBe(300);
    expect(
      matchProgram(
        card,
        { ...profile, foreignLanguage: "Китайский" },
        "paid",
        2026,
      ).consideredScore,
    ).toBeNull();
    expect(
      matchProgram(card, profile, "paid", 2027).consideredScore,
    ).toBeNull();
  });
  it("сохраняет тарифы за семестр и не приписывает архив бюджету или договору", () => {
    expect(cards.every((c) => c.tuition === null)).toBe(true);
    const fees = intake.additionalRows.filter((r) => r.kind === "tuition");
    expect(fees).toHaveLength(114);
    expect(fees.every((r) => r.period === "semester")).toBe(true);
    const archive = intake.additionalRows.filter(
      (r) => r.kind === "passing_score",
    );
    expect(archive).toHaveLength(245);
    expect(archive.every((r) => r.funding === null && r.year <= 2025)).toBe(
      true,
    );
    for (const [funding, count] of [
      ["budget", 49],
      ["paid", 77],
    ] as const) {
      const matches = cards.map((c) => matchProgram(c, profile, funding, 2026));
      expect(matches.filter((r) => r.consideredScore !== null)).toHaveLength(
        count,
      );
      expect(matches.every((r) => r.margin === null)).toBe(true);
    }
  });
  it("различает бюджет СПО по источнику средств и договор после 9 и 11 классов", () => {
    const seats = intake.additionalRows.filter((r) => r.sourceId === "splan");
    expect(
      seats
        .filter((r) => r.code === "09.02.11" && r.funding === "budget")
        .map((r) => [r.competition, r.value]),
    ).toEqual([
      ["федеральный бюджет", 25],
      ["бюджет Санкт-Петербурга", 25],
    ]);
    expect(
      seats
        .filter((r) => r.code === "40.02.04" && r.funding === "paid")
        .map((r) => r.value),
    ).toEqual([90, 60]);
  });
});
