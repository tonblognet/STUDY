import { describe, expect, it } from "vitest";
import {
  budgetTotal,
  collegeAdmissionsSchema,
  collegePlansForYear,
  getCollegeAdmissionYears,
  getCollegeAdmissions,
} from "./admissions";

const vladimir = getCollegeAdmissions("college-103410")!;
const kotlas = getCollegeAdmissions("college-103176")!;
const spask = getCollegeAdmissions("college-109725")!;

describe("college admission plans", () => {
  it("uses only the unambiguous budget rows at the shipbuilding college in 2027", () => {
    const { groups } = getCollegeAdmissions("college-112727", 2027)!.plan;
    expect(groups).toHaveLength(23);
    expect(budgetTotal(groups.filter((g) => g.afterGrade === 9))).toBe(975);
    expect(budgetTotal(groups.filter((g) => g.afterGrade === 11))).toBe(25);
    expect(groups.every((g) => g.nonBudgetPlaces === null)).toBe(true);
    expect(groups.some((g) => g.code === "09.02.17")).toBe(false);
    expect(groups.filter((g) => g.code === "15.01.05")).toMatchObject([
      { afterGrade: 9, durationMonths: 22, budgetPlaces: 75 },
      { afterGrade: 11, durationMonths: 10, budgetPlaces: 25 },
    ]);
  });

  it("separates personal and company funding from application counts", () => {
    const { groups } = getCollegeAdmissions("college-103126", 2026)!.plan;
    expect(budgetTotal(groups)).toBeNull();
    expect(groups.find((g) => g.code === "13.02.13")).toMatchObject({
      nonBudgetPlaces: 20,
      note: expect.stringContaining("5 за счёт физических лиц"),
    });
    expect(groups.filter((g) => g.code === "18.01.34")).toHaveLength(2);
  });

  it("preserves selection, tuition and correspondence study in the regional plans", () => {
    const rubtsovsk = getCollegeAdmissions("college-102303", 2026)!.plan;
    expect(
      rubtsovsk.groups.find((g) => g.code === "49.02.01")?.selection,
    ).toContain("нормативы");
    const murom = getCollegeAdmissions("college-103424", 2026)!.plan;
    expect(murom.tuitionPeriod).toBe("year");
    expect(murom.groups.every((g) => g.tuitionRoubles === 106700)).toBe(true);
    const astrakhan = getCollegeAdmissions("college-103248", 2026)!.plan;
    expect(astrakhan.groups.filter((g) => g.code === "44.02.02")).toMatchObject(
      [
        { afterGrade: 9, form: "Очная", budgetPlaces: 75, nonBudgetPlaces: 50 },
        {
          afterGrade: 11,
          form: "Заочная",
          budgetPlaces: 0,
          nonBudgetPlaces: 25,
        },
      ],
    );
  });

  it("keeps the previous intake separate and never falls back for an explicit year", () => {
    expect(getCollegeAdmissions(spask.slug, 2025)).toBeUndefined();
    expect(getCollegeAdmissions(kotlas.slug, 2027)).toBeUndefined();
    expect(getCollegeAdmissionYears("college-0")).toEqual([]);
    expect(getCollegeAdmissionYears(spask.slug)).toEqual([2027, 2026]);
    expect(getCollegeAdmissions(spask.slug, 2027)).toBe(spask);
    const previous = getCollegeAdmissions(spask.slug, 2026)!.plan;
    expect(previous.groups).toHaveLength(11);
    expect(previous.groups.find((row) => row.form === "Заочная")).toMatchObject(
      {
        code: "08.02.01",
        afterGrade: 11,
        tuitionRoubles: 80000,
        nonBudgetPlaces: 50,
      },
    );
    expect(previous.groups.filter((row) => row.selection)).toHaveLength(3);
    expect(spask.plan.groups.every((row) => row.tuitionRoubles === null)).toBe(
      true,
    );
  });

  it("does not turn a missing group count into zero", () => {
    const [group] = spask.plan.groups;
    expect(budgetTotal([])).toBeNull();
    expect(budgetTotal([group, { ...group, budgetPlaces: null }])).toBeNull();
    expect(budgetTotal([{ ...group, budgetPlaces: 0 }])).toBe(0);
    expect(budgetTotal(spask.plan.groups)).toBe(350);
  });

  it("counts the 2027 St Petersburg plans by entry grade without losing part-time seats", () => {
    const orders = collegePlansForYear(2027).filter(({ college }) =>
      ["college-109725", "college-109952", "college-109962"].includes(
        college.slug,
      ),
    );
    expect(orders).toHaveLength(3);
    const groups = orders.flatMap(({ plan }) => plan.groups);
    expect(groups).toHaveLength(52);
    expect(budgetTotal(groups)).toBe(2185);
    expect(budgetTotal(groups.filter((g) => g.afterGrade === 9))).toBe(1600);
    expect(budgetTotal(groups.filter((g) => g.afterGrade === 11))).toBe(585);
  });

  it("keeps the Kotin Academy evening places apart from correspondence study", () => {
    const { plan } = getCollegeAdmissions("college-109962")!;
    expect(plan.year).toBe(2027);
    expect(plan.source.section).toContain("Приложение № 1");
    expect(plan.groups).toHaveLength(26);
    expect(budgetTotal(plan.groups)).toBe(1060);
    expect(plan.groups.filter((g) => g.form !== "Очная")).toMatchObject([
      {
        code: "15.02.09",
        afterGrade: 11,
        form: "Очно-заочная",
        budgetPlaces: 15,
      },
      {
        code: "15.02.16",
        afterGrade: 11,
        form: "Очно-заочная",
        budgetPlaces: 30,
      },
      {
        code: "27.02.07",
        afterGrade: 11,
        form: "Очно-заочная",
        budgetPlaces: 15,
      },
    ]);
  });

  it("keeps the Transport Academy correspondence places separate", () => {
    const { plan } = getCollegeAdmissions("college-109952")!;
    expect(plan.source.section).toContain("Приложение № 5");
    expect(plan.groups).toHaveLength(18);
    expect(budgetTotal(plan.groups)).toBe(775);
    expect(budgetTotal(plan.groups.filter((g) => g.form === "Заочная"))).toBe(
      200,
    );
    expect(plan.groups.filter((g) => g.code === "23.02.01")).toMatchObject([
      { afterGrade: 9, form: "Очная", budgetPlaces: 75 },
      { afterGrade: 11, form: "Очная", budgetPlaces: 25 },
      { afterGrade: 11, form: "Заочная", budgetPlaces: 75 },
    ]);
  });

  it("counts targeted seats within the 2026 total and only in that year", () => {
    const seats = (year: number) =>
      getCollegeAdmissions("college-109952", year)!.plan.groups.find(
        (group) => group.code === "38.02.01" && group.form === "Заочная",
      );
    expect(seats(2026)).toMatchObject({
      afterGrade: 11,
      budgetPlaces: 50,
      note: expect.stringContaining("25 мест на целевое обучение"),
    });
    expect(seats(2027)?.note).toBeUndefined();
  });

  it("uses only the 2027 budget columns from the St Petersburg order", () => {
    const { plan } = spask;
    expect(plan.year).toBe(2027);
    expect(plan.source.section).toContain("№ 232");
    expect(plan.groups).toHaveLength(8);
    expect(
      plan.groups.map(({ code, afterGrade, budgetPlaces }) => [
        code,
        afterGrade,
        budgetPlaces,
      ]),
    ).toEqual([
      ["07.02.01", 11, 25],
      ["08.02.01", 9, 150],
      ["08.02.01", 11, 25],
      ["08.02.13", 9, 50],
      ["08.02.14", 9, 25],
      ["08.02.15", 9, 25],
      ["08.02.15", 11, 25],
      ["21.02.20", 9, 25],
    ]);
    for (const group of plan.groups) {
      expect(group).toMatchObject({
        form: "Очная",
        tuitionRoubles: null,
        nonBudgetPlaces: null,
        selection: null,
        durationMonths: null,
      });
    }
  });

  it("does not mistake the Perm announcement for a published 2027 intake", () => {
    const { plan } = getCollegeAdmissions("college-105929")!;
    expect(plan.year).toBe(2026);
    expect(plan.groups.filter(({ code }) => code === "31.02.01")).toMatchObject(
      [
        { afterGrade: 11, form: "Очная", budgetPlaces: 100 },
        { afterGrade: 11, form: "Очно-заочная", budgetPlaces: 25 },
        { afterGrade: 9, form: "Очная", budgetPlaces: 200 },
      ],
    );
  });

  it("keeps Perm study modes and grades apart and preserves explicit zeroes", () => {
    const plan = getCollegeAdmissions("college-105908")!.plan;
    expect(plan.year).toBe(2026);
    expect(plan.groups.filter(({ code }) => code === "13.02.13")).toMatchObject(
      [
        { afterGrade: 9, form: "Очная", budgetPlaces: 50, nonBudgetPlaces: 14 },
        {
          afterGrade: 9,
          form: "Заочная",
          durationMonths: 49,
          budgetPlaces: 0,
          nonBudgetPlaces: 20,
        },
        {
          afterGrade: 11,
          form: "Заочная",
          durationMonths: 37,
          budgetPlaces: 0,
          nonBudgetPlaces: 20,
        },
      ],
    );
    expect(plan.groups.filter(({ code }) => code === "15.02.18")).toMatchObject(
      [
        { afterGrade: 9, form: "Очная", budgetPlaces: 25 },
        { afterGrade: 11, form: "Очная", budgetPlaces: 0 },
      ],
    );
  });

  it("keeps campuses distinct and excludes Ozery from the head college", () => {
    const sites = getCollegeAdmissions("college-111121")!.plan.groups.filter(
      ({ code }) => code === "09.02.06",
    );
    expect(sites).toMatchObject([
      { campus: expect.stringContaining("Долгое Ледово"), budgetPlaces: 26 },
      { campus: expect.stringContaining("Малопролетарской"), budgetPlaces: 26 },
    ]);
    const egorievsk = getCollegeAdmissions("college-104897")!.plan.groups;
    expect(egorievsk).toHaveLength(9);
    expect(egorievsk.every(({ campus }) => campus?.includes("Егорьевск"))).toBe(
      true,
    );
  });

  it("distinguishes monthly and semester fees from first-year prices", () => {
    const kotovo = getCollegeAdmissions("college-103516")!.plan;
    expect(kotovo.tuitionPeriod).toBeNull();
    expect(
      kotovo.groups.filter(({ code }) => code === "21.02.01"),
    ).toMatchObject([
      {
        afterGrade: 9,
        tuitionRoubles: null,
        note: expect.stringContaining("в месяц"),
      },
      {
        afterGrade: 11,
        tuitionRoubles: null,
        note: expect.stringContaining("семестр"),
      },
    ]);
    const nazarovo = getCollegeAdmissions("college-102726")!.plan;
    expect(nazarovo.tuitionPeriod).toBe("first_year");
    expect(
      nazarovo.groups.filter(({ code }) => code === "13.02.01"),
    ).toMatchObject([
      { form: "Очная", tuitionRoubles: 94900 },
      { form: "Заочная", tuitionRoubles: 55000, budgetPlaces: null },
    ]);
  });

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

  it("allows another year for the same college but rejects two plans in the same year", () => {
    const next = structuredClone(vladimir);
    next.plan.year++;
    expect(valid(next, vladimir)).toBe(true);
    expect(valid(next, vladimir, next)).toBe(false);
  });

  it("pins the external PDF to one reviewed file, college and plan year", () => {
    expect(valid(spask)).toBe(true);
    expect(valid({ ...spask, slug: kotlas.slug })).toBe(false);
    expect(valid({ ...spask, plan: { ...spask.plan, year: 2026 } })).toBe(
      false,
    );
    for (const change of [
      { kind: "html" },
      { url: spask.plan.source.url + "/other" },
      { sha256: "0".repeat(64) },
    ]) {
      const source = { ...spask.plan.source, ...change };
      expect(valid({ ...spask, plan: { ...spask.plan, source } })).toBe(false);
    }
  });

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
