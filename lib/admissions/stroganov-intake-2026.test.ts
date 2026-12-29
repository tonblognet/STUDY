import { describe, expect, it } from "vitest";
import pack from "@/data-sources/release/2026-12/evidence/2026-12-29-stroganov-admissions.json";
import { packagePrograms } from "./package-programs";

describe("РГХПУ, очное поступление после школы в 2026 году", () => {
  const cards = packagePrograms(pack);
  it("разделяет минимумы двух творческих испытаний по условиям финансирования", () => {
    const creative = cards.filter((x) => x.additionalExams);
    expect(creative).toHaveLength(20);
    for (const card of creative) {
      expect(
        card.additionalExams?.map((e) => [
          e.minimum.value,
          e.paidMinimum?.value,
          e.maximum.value,
        ]),
      ).toEqual([
        [40, 10, 100],
        [40, 20, 100],
      ]);
    }
    expect(
      creative.filter(
        (x) => x.additionalExams?.[1]?.title.value === "Рисунок и скульптура",
      ),
    ).toHaveLength(1);
    expect(
      cards.find((x) => x.code === "50.03.04")?.examRequirements.at(-1)
        ?.foreignLanguages,
    ).toEqual(["Английский"]);
  });
  it("сверяет итоги приложения 5 и не публикует противоречивые квоты", () => {
    expect(cards).toHaveLength(21);
    expect(cards.reduce((a, x) => a + (x.budgetPlaces ?? 0), 0)).toBe(264);
    expect(cards.reduce((a, x) => a + (x.paidPlaces ?? 0), 0)).toBe(189);
    expect(pack.pendingReview.map((x) => x.label)).toEqual([
      "Графический дизайн",
      "Дизайн средств транспорта",
    ]);
    for (const row of pack.pendingReview)
      expect(pack.programs.find((p) => p.title === row.label)?.quotas).toEqual(
        {},
      );
  });
});
