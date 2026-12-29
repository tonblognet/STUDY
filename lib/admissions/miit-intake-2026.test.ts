import { describe, expect, it } from "vitest";
import pack from "@/data-sources/release/2026-12/evidence/2026-12-29-miit-admissions.json";
import { packagePrograms } from "./package-programs";

describe("Основные конкурсы РУТ (МИИТ) 2026 года", () => {
  const cards = packagePrograms(pack);
  it("различает базовое высшее образование, три формы и дистанционные технологии", () => {
    expect(new Set(cards.map((x) => x.level))).toEqual(
      new Set(["Базовое высшее образование"]),
    );
    expect(new Set(cards.map((x) => x.slug)).size).toBe(70);
    expect(
      ["Очная", "Очно-заочная", "Заочная"].map(
        (f) => cards.filter((x) => x.form === f).length,
      ),
    ).toEqual([49, 7, 14]);
    expect(
      cards
        .filter((x) => x.code === "38.03.05")
        .map((x) => [
          x.title.includes("дистанционных"),
          x.paidPlaces,
          x.paidPassingHistory?.[0]?.value,
        ]),
    ).toEqual([
      [false, 30, 190],
      [true, 24, 169],
    ]);
    expect(
      cards.some((x) => x.code === "40.03.01" && x.form === "Заочная"),
    ).toBe(false);
  });
  it("не распределяет места многопрофильного конкурса и не подменяет проходной средним баллом или квотой", () => {
    expect(cards.reduce((a, x) => a + (x.budgetPlaces ?? 0), 0)).toBe(2396);
    expect(cards.reduce((a, x) => a + (x.paidPlaces ?? 0), 0)).toBe(3429);
    expect(cards.flatMap((c) => c.passingHistory)).toHaveLength(33);
    expect(cards.flatMap((c) => c.paidPassingHistory ?? [])).toHaveLength(65);
    const math = cards.find((x) => x.slug === "miit-1000001")!;
    expect(math.passingHistory).toMatchObject([
      { year: 2026, value: 257, examScale: 300 },
    ]);
    expect(math.paidPassingHistory).toMatchObject([
      { year: 2026, value: 185, examScale: 300 },
    ]);
    const reserved = cards.filter(
      (x) => x.form === "Заочная" && ["23.05.03", "23.05.06"].includes(x.code),
    );
    expect(
      reserved.map((x) => [x.budgetPlaces, x.passingHistory.length]),
    ).toEqual([
      [30, 0],
      [15, 0],
    ]);
  });
  it("проверяет шкалу ДВИ и хранит цену первого семестра отдельно от годовой", () => {
    const customs = cards.filter((c) => c.code === "38.05.02");
    expect(customs).toHaveLength(3);
    for (const c of customs) {
      expect(c.examRequirements).toHaveLength(2);
      expect(c.additionalExams).toMatchObject([
        { maximum: { value: 100 }, paidMinimum: { value: 30 } },
      ]);
    }
    expect(cards.every((c) => c.tuition === null)).toBe(true);
    const prices = pack.additionalRows.filter((r) => r.kind === "tuition");
    expect(prices).toHaveLength(70);
    expect(prices.every((r) => r.period === "semester")).toBe(true);
  });
});
