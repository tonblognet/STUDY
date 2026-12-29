import { describe, expect, it } from "vitest";
import anapa from "@/data-sources/release/2026-12/evidence/2026-12-29-russia-10003401-admissions.json";
import klin from "@/data-sources/release/2026-12/evidence/2026-12-29-russia-10000769-admissions.json";
import pavlovsky from "@/data-sources/release/2026-12/evidence/2026-12-29-russia-10000780-admissions.json";
import pyatigorsk from "@/data-sources/release/2026-12/evidence/2026-12-29-russia-10000782-admissions.json";
import sochi from "@/data-sources/release/2026-12/evidence/2026-12-29-russia-10000787-admissions.json";
import { packagePrograms } from "./package-programs";

describe("Приём в российские филиалы РГСУ в 2026 году", () => {
  const packs = [anapa, klin, pavlovsky, pyatigorsk, sochi];
  const all = packs.flatMap(packagePrograms);
  it("различает площадки, стоимость и прочерки вместо бюджетного набора", () => {
    expect(packs.map((p) => p.programs.length)).toEqual([7, 6, 3, 8, 11]);
    expect(new Set(all.map((x) => x.slug)).size).toBe(35);
    expect(all.every((x) => x.tuition !== null && x.campus !== "Москва")).toBe(
      true,
    );
    expect(all.filter((x) => x.budgetPlaces !== null)).toHaveLength(4);
    expect(all.reduce((a, x) => a + (x.budgetPlaces ?? 0), 0)).toBe(36);
    expect(all.reduce((a, x) => a + x.paidPlaces!, 0)).toBe(699);
    expect(all.filter((x) => x.additionalExams).map((x) => x.campus)).toEqual([
      "Клин",
      "Сочи",
    ]);
  });
  it("учитывает ДВИ и языки филиала и исключает заочную таблицу СПО с другим годом", () => {
    expect(
      all
        .flatMap((c) => c.examRequirements)
        .filter((x) => x.subjects.includes("Иностранный язык")),
    ).toHaveLength(17);
    for (const p of packs) {
      const spo = p.additionalRows.filter((x) => x.sourceId === "rgp37");
      expect(spo.length).toBeGreaterThan(0);
      expect(
        spo.every((x) => x.form === "Очная" && !x.section.startsWith("С. 3,")),
      ).toBe(true);
    }
    const essay = all.find(
      (c) => c.code === "42.03.02" && c.campus === "Сочи",
    )!;
    expect(essay.additionalExams?.[0].minimum.value).toBe(40);
    expect(
      essay.examRequirements[0].paidSubjectMinimums?.["Литература"].value,
    ).toBe(40);
  });
});
