import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { verifiedOccupancy } from "@/lib/admissions/occupancy";
import { programs, type Program } from "@/lib/data";
import { OccupancyMeter } from "./budget-occupancy";

const now = new Date("2026-08-06T15:00:00Z");
const school = { slug: "fixture", website: "https://www.example.edu" };
const sample = {
  universitySlug: school.slug,
  programSlug: "fixture-math",
  title: "Математика",
  year: 2026,
  form: "Очная",
  code: "01.03.01",
  campus: "Основной",
  planUrl: "https://example.edu/plan",
  planSection: "Таблица 2, строка 1",
  kind: "enrolled",
  scope: "all_budget_places",
  total: 40,
  enrolled: 12,
  asOf: "2026-08-06T13:00:00+03:00",
  status: "verified",
  source: {
    kind: "html",
    url: "https://admission.example.edu/enrollment",
    section: "Группа 1",
    checkedBy: "Тест",
    checkedAt: "2026-08-06T15:00:00+03:00",
  },
};
const base = programs[0];
const program: Program = {
  ...base,
  universitySlug: school.slug,
  slug: sample.programSlug,
  title: sample.title,
  code: sample.code,
  form: "Очная",
  campus: sample.campus,
  trust: { ...base.trust, dataYear: 2026, status: "verified" },
  budgetPlacesValue: {
    ...base.budgetPlacesValue,
    year: 2026,
    status: "verified",
    value: 40,
    sourceUrl: sample.planUrl,
    sourceSection: sample.planSection,
  },
};
const check = (entries: unknown[], group = program) =>
  verifiedOccupancy({ schemaVersion: 1, entries }, group, school, now);

describe("зачисление на бюджет", () => {
  it("закрывает последнюю сводку года в полночь по Москве даже в открытой вкладке", () => {
    const data = {
      schemaVersion: 1,
      entries: [
        {
          ...sample,
          asOf: "2026-12-31T23:50:00+03:00",
          source: { ...sample.source, checkedAt: "2026-12-31T23:55:00+03:00" },
        },
      ],
    };
    const midnight = Date.parse("2027-01-01T00:00:00+03:00");
    expect(
      verifiedOccupancy(data, program, school, new Date(midnight - 1))
        ?.expiresAt,
    ).toBe(midnight);
    expect(
      verifiedOccupancy(data, program, school, new Date(midnight)),
    ).toBeNull();
  });
  it("выводит фактическое число, план, остаток, дату и источник одного среза", () => {
    const data = check([sample]);
    expect(data).not.toBeNull();
    const html = renderToStaticMarkup(<OccupancyMeter data={data!} />);
    expect(html).toContain("12 из 40");
    expect(html).toContain("Не занято — 28");
    expect(html).toContain("06.08.2026");
    expect(html).toContain("13:00 мск");
    expect(html).toContain(sample.source.url);
    expect(html).toContain('value="12"');
    expect(html).toContain('max="40"');
    expect(check([{ ...sample, enrolled: 0 }])?.enrolled).toBe(0);
  });
  it("скрывает пропуск, конфликт, неизвестный план и непроверенную карточку", () => {
    expect(check([])).toBeNull();
    expect(check([sample, { ...sample, enrolled: 14 }])).toBeNull();
    expect(
      check([sample], {
        ...program,
        budgetPlacesValue: { ...program.budgetPlacesValue, value: null },
      }),
    ).toBeNull();
    expect(
      check([sample], {
        ...program,
        trust: { ...program.trust, status: "pending_review" },
      }),
    ).toBeNull();
  });
  it.each([
    { year: 2025 },
    { campus: "Филиал" },
    { form: "Заочная" },
    { title: "Физика" },
    { programSlug: "other" },
    { universitySlug: "other" },
    { code: "01.03.02" },
    { planUrl: "https://example.edu/another" },
    { planSection: "Таблица 2, строка 2" },
    { kind: "applications" },
    { scope: "general_competition" },
    { status: "pending_review" },
    { enrolled: null },
    { enrolled: -1 },
    { enrolled: 1.5 },
    { enrolled: 41 },
    { total: 39 },
    { asOf: "2026-08-05T15:00:00Z" },
    { asOf: "2026-08-06T18:00:00Z" },
    { source: { ...sample.source, checkedAt: "2026-08-06T18:00:00Z" } },
    { source: { ...sample.source, url: "https://example.edu.fake.test/" } },
    {
      source: {
        ...sample.source,
        url: "https://impersonator.test@example.edu/",
      },
    },
    { source: { ...sample.source, url: "http://example.edu/" } },
  ])("не публикует неверные данные %j", (change) => {
    expect(check([{ ...sample, ...change }])).toBeNull();
  });
});
