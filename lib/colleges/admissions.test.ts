import { describe, expect, it } from "vitest";
import { collegeAdmissionsSchema, getCollegeAdmissions } from "./admissions";

const vladimir = getCollegeAdmissions("college-103410")!;
const kotlas = getCollegeAdmissions("college-103176")!;

describe("college admission plans", () => {
  it("keeps the two entry grades and the shared medical entrance test", () => {
    expect(vladimir.plan.year).toBe(2026);
    expect(vladimir.plan.groups).toHaveLength(12);
    const medicine = vladimir.plan.groups.filter(
      (row) => row.code === "31.02.01" && row.form === "Очная",
    );
    expect(medicine).toMatchObject([
      {
        afterGrade: 9,
        budgetPlaces: 25,
        nonBudgetPlaces: null,
        tuitionRoubles: null,
        selection: "Психологическое тестирование",
      },
      {
        afterGrade: 11,
        budgetPlaces: 50,
        nonBudgetPlaces: 25,
        tuitionRoubles: 150000,
        selection: "Психологическое тестирование",
      },
    ]);
    expect(
      vladimir.plan.groups.filter((row) => row.tuitionRoubles !== null),
    ).toHaveLength(8);
  });

  it("separates annual prices, employer sponsorship and first-year fees", () => {
    expect(vladimir.plan.tuitionPeriod).toBe("first_year");
    const plan = getCollegeAdmissions("college-104958")!.plan;
    expect(plan.tuitionPeriod).toBe("year");
    expect(plan.groups.find((row) => row.code === "18.02.14")).toMatchObject({
      nonBudgetPlaces: 20,
      tuitionRoubles: null,
      note: expect.stringContaining("УРАЛХИМ"),
    });
    const combined = getCollegeAdmissions("college-105055")!.plan.groups;
    expect(combined.every((row) => row.afterGrade === null)).toBe(true);
    expect(combined.reduce((sum, row) => sum + row.nonBudgetPlaces!, 0)).toBe(
      540,
    );
    for (const [slug, count] of [
      ["college-102802", 270],
      ["college-104957", 925],
    ] as const) {
      expect(
        getCollegeAdmissions(slug)!.plan.groups.reduce(
          (sum, row) => sum + row.budgetPlaces!,
          0,
        ),
      ).toBe(count);
    }
  });

  it("links the published schedule only to the full-time intake", () => {
    const groups = getCollegeAdmissions("college-105055")!.plan.groups;
    const tests = groups.filter((row) => row.selection !== null);
    expect(tests).toHaveLength(4);
    expect(tests.every((row) => row.form === "Очная")).toBe(true);
    expect(tests.find((row) => row.code === "43.02.17")?.selection).toContain(
      "13 августа 2026",
    );
  });

  it("does not merge evening nursing groups in different cities", () => {
    const nursing = vladimir.plan.groups.filter(
      (row) => row.code === "34.02.01" && row.form === "Очно-заочная",
    );
    expect(nursing).toMatchObject([
      { campus: "Владимир", nonBudgetPlaces: 75, afterGrade: null },
      { campus: "Гусь-Хрустальный", nonBudgetPlaces: 25, afterGrade: null },
    ]);
  });

  it("keeps the historical budget cutoffs independent of current entry grades", () => {
    const groups = vladimir.history!.groups;
    expect(groups.flatMap((row) => row.scores)).toHaveLength(22);
    expect(groups.find((row) => row.code === "31.02.05")).toBeUndefined();
    expect(groups.filter((row) => row.code === "31.02.03")).toMatchObject([
      {
        afterGrade: 9,
        scores: [
          { year: 2025, value: 4.31 },
          { year: 2024, value: 4.25 },
          { year: 2023, value: 4.39 },
          { year: 2022, value: 3.79 },
        ],
      },
      { afterGrade: null, scores: [{ year: 2025, value: 3.86 }] },
    ]);
    expect(kotlas.history).toBeNull();
    expect(getCollegeAdmissions("college-109606")).toBeUndefined();
  });

  it("preserves blank non-budget cells and both Kotlas teacher intakes", () => {
    const { groups } = kotlas.plan;
    expect(groups).toHaveLength(7);
    expect(groups.every((row) => row.enrollmentDate === "2026-08-17")).toBe(
      true,
    );
    expect(groups.map((row) => row.nonBudgetPlaces)).toEqual([
      5,
      5,
      5,
      null,
      5,
      null,
      null,
    ]);
    expect(groups.filter((row) => row.code === "44.02.02")).toMatchObject([
      { afterGrade: 9, budgetPlaces: 50, durationMonths: 46 },
      { afterGrade: 11, budgetPlaces: 15, durationMonths: 34 },
    ]);
  });
});

describe("validation of college admissions", () => {
  const valid = (...colleges: unknown[]) =>
    collegeAdmissionsSchema.safeParse({ schemaVersion: 1, colleges }).success;

  it("requires a period exactly when prices are available", () => {
    const withFees = structuredClone(vladimir);
    withFees.plan.tuitionPeriod = null;
    expect(valid(withFees)).toBe(false);
    const withoutFees = structuredClone(kotlas);
    withoutFees.plan.tuitionPeriod = "year";
    expect(valid(withoutFees)).toBe(false);
  });

  it("allows missing duration or qualification without substituting a zero or blank", () => {
    const copy = structuredClone(kotlas);
    const group = copy.plan.groups[0];
    group.durationMonths = null;
    group.qualification = null;
    expect(valid(copy)).toBe(true);
    group.durationMonths = 0;
    expect(valid(copy)).toBe(false);
    group.durationMonths = 34;
    group.qualification = " ";
    expect(valid(copy)).toBe(false);
  });

  it("accepts only a verified, dated source on that college’s official domain", () => {
    for (const change of [
      { url: "https://vbmk33.ru.example.org/plan" },
      { url: "https://name:password@vbmk33.ru/plan" },
      { url: kotlas.plan.source.url },
      { url: "javascript:alert(1)" },
      { checkedAt: "2026" },
      { sha256: "f" },
      { status: "pending_review" },
    ]) {
      expect(
        valid({
          ...vladimir,
          plan: {
            ...vladimir.plan,
            source: { ...vladimir.plan.source, ...change },
          },
        }),
      ).toBe(false);
    }
    expect(valid({ ...kotlas, history: vladimir.history })).toBe(false);
  });

  it("rejects duplicated groups, mismatched dates, invalid scores and extraneous fields", () => {
    expect(valid(vladimir, vladimir)).toBe(false);
    const copy = structuredClone(vladimir);
    const group = copy.plan.groups[0];
    copy.plan.groups.push(group);
    expect(valid(copy)).toBe(false);
    copy.plan.groups.pop();
    group.enrollmentDate = "2025-08-17";
    expect(valid(copy)).toBe(false);
    group.enrollmentDate = null;
    group.budgetPlaces = 0;
    expect(valid(copy)).toBe(true);
    group.budgetPlaces = -1;
    expect(valid(copy)).toBe(false);
    group.budgetPlaces = 50;
    const score = copy.history!.groups[0].scores[0];
    score.value = 89;
    expect(valid(copy)).toBe(false);
    score.value = 4.89;
    score.year = copy.plan.year;
    expect(valid(copy)).toBe(false);
    expect(valid({ ...kotlas, unknown: true })).toBe(false);
  });
});
