import { describe, expect, it } from "vitest";
import catalog from "@/data-sources/admissions/facts.json";
import intake from "@/data-sources/release/2026-12/evidence/2026-12-09-mipt-admissions.json";
import tariffs from "@/data-sources/release/2026-12/evidence/2026-12-30-mipt-tuition.json";
import { packagePrograms } from "./package-programs";

describe("МФТИ, набор 2026 года и новые договоры 2027/28", () => {
  const rates = catalog.facts.filter(
    (fact) =>
      fact.universitySlug === "mipt" &&
      fact.year === 2027 &&
      fact.kind === "tuition",
  );
  it("оставляет у 18 групп БВО собственные цены и условия 2026 года", () => {
    const groups = packagePrograms(intake);
    expect(groups).toHaveLength(18);
    for (const group of groups) {
      expect(group.level).toBe("Базовое высшее образование");
      expect(group.tuitionValue.year).toBe(2026);
      expect(group.nextIntake).toBeUndefined();
    }
    expect(groups.find((p) => p.slug === "mipt-01-03-02-fpmi")?.tuition).toBe(
      1014000,
    );
  });
  it("сверяет годовые цены с редакциями приказов и разделяет язык и школу", () => {
    expect(rates).toHaveLength(51);
    expect(
      rates.every(
        (r) =>
          r.period === "year" &&
          r.funding === "paid" &&
          r.form === null &&
          r.campus === null,
      ),
    ).toBe(true);
    expect(rates.filter((r) => r.value === 1521000)).toHaveLength(11);
    expect(rates.some((r) => r.value === 3000000)).toBe(false);
    expect(rates.find((r) => r.label.startsWith("ФБВТ"))).toMatchObject({
      code: null,
      value: 2300000,
      source: { sha256: tariffs.sources.order6839.sha256 },
    });
    expect(
      rates.find((r) => r.label.startsWith("БВО и бакалавриат"))?.value,
    ).toBe(1624500);
    const online = rates.filter((r) => r.label.includes("Пуск"));
    expect(online).toHaveLength(2);
    expect(
      online.every(
        (r) =>
          r.value === 698000 &&
          r.source.sha256 === tariffs.sources.order7334.sha256,
      ),
    ).toBe(true);
    expect(
      rates.filter((r) => r.label.startsWith("ВШСИ")).map((r) => r.value),
    ).toEqual([2230000, 1550000]);
  });
});
