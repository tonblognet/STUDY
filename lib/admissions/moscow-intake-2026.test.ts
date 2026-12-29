import ostankino from "@/data-sources/release/2026-12/evidence/2026-12-29-moscow-666669570-admissions.json";
import mabiu from "@/data-sources/release/2026-12/evidence/2026-12-29-moscow-110295-admissions.json";
import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import mgeu from "@/data-sources/release/2026-12/evidence/2026-12-29-mgeu-admissions.json";
import { packagePrograms } from "./package-programs";

describe("МГЭУ, Москва, 2026", () => {
  const cards = packagePrograms(mgeu);

  it("разделяет места по профилям и формам без повторного учёта итогов", () => {
    const { extractText, sha256, sha256Basis } = mgeu.sources.admission;
    expect(sha256Basis).toBe("extract-only");
    expect(createHash("sha256").update(extractText).digest("hex")).toBe(sha256);
    expect(extractText.split("\n")).toHaveLength(47);
    expect(cards).toHaveLength(44);
    const extra = mgeu.additionalRows.filter(
      (row) => row.funding === "paid" && row.kind === "places",
    );
    expect(extra).toHaveLength(3);
    const seats = cards.reduce((sum, row) => sum + row.paidPlaces!, 0);
    expect(seats).toBe(606);
    expect(extra.reduce((sum, row) => sum + row.value, seats)).toBe(660);
    expect(cards.every((row) => row.budgetPlaces === 0)).toBe(true);
    expect(cards.filter((row) => row.additionalExams)).toHaveLength(13);
    expect(
      cards.filter((row) => row.tuition === null).map((row) => row.slug),
    ).toEqual(["mgeu-38-05-02-3-mixed"]);
  });

  it("различает испытания после школы у профилей журналистики", () => {
    const journalism = cards.filter((row) => row.code === "42.03.02");
    expect(journalism).toHaveLength(9);
    for (const row of journalism) {
      if (row.title.includes("корреспондента")) {
        expect(row.additionalExams?.[0].minimum.value).toBe(60);
        expect(row.additionalExams?.[0].maximum.value).toBe(100);
        expect(row.examRequirements).toHaveLength(2);
      } else {
        expect(row.additionalExams).toBeUndefined();
        expect(
          row.examRequirements[2]?.paidSubjectMinimums?.["География"].value,
        ).toBe(37);
      }
    }
  });
});

describe("Московские платные конкурсы 2026 года", () => {
  it("оставляет пустыми неподтверждённые места и стоимость МИТРО", () => {
    const cards = packagePrograms(ostankino);
    expect(cards).toHaveLength(9);
    expect(cards.filter((row) => row.form === "Заочная")).toHaveLength(2);
    expect(
      cards.every(
        (row) =>
          row.paidPlaces === null &&
          row.budgetPlaces === null &&
          row.tuition === null,
      ),
    ).toBe(true);
    expect(cards.filter((row) => row.additionalExams)).toHaveLength(8);
    const ad = cards.find((row) => row.code === "42.03.01")!;
    expect(
      ad.examRequirements[2]?.paidSubjectMinimums?.["Информатика"].value,
    ).toBe(50);
    expect(ad.examRequirements[2]?.paidSubjectMinimums?.["История"].value).toBe(
      45,
    );
  });
  it("различает минимумы по математике, формы и программы магистратуры МАБиУ", () => {
    const cards = packagePrograms(mabiu);
    expect(cards).toHaveLength(18);
    expect(cards.reduce((total, row) => total + row.paidPlaces!, 0)).toBe(996);
    expect(cards.filter((row) => row.additionalExams)).toHaveLength(5);
    expect(
      cards
        .filter((row) => row.code === "38.03.03")
        .map((row) => row.examRequirements[1].minimum.value),
    ).toEqual([27, 27]);
    expect(
      cards
        .filter((row) => row.code === "38.03.02")
        .map((row) => row.examRequirements[1].minimum.value),
    ).toEqual([35, 35]);
    expect(
      mabiu.additionalRows
        .filter((row) => row.kind === "places" && row.funding === "paid")
        .reduce((n, row) => n + row.value, 0),
    ).toBe(360);
    expect(mabiu.additionalRows.some((row) => row.kind === "tuition")).toBe(
      false,
    );
  });
});
