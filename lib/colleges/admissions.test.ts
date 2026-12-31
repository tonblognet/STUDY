import { describe, expect, it } from "vitest";
import { branchesByHead } from "./registry";
import {
  budgetTotal,
  collegeFilters,
  collegePlanGroupCity,
  filteredCollegeAdmissions,
  hasCollegeIntake,
  collegeAdmissionsSchema,
  collegePlansForYear,
  getCollegeAdmissionYears,
  getCollegeAdmissions,
} from "./admissions";

const vladimir = getCollegeAdmissions("college-103410")!;
const kotlas = getCollegeAdmissions("college-103176")!;
const spask = getCollegeAdmissions("college-109725")!;

describe("college admission plans", () => {
  it("сверяет формы и места основного конкурса Минобразования Нижегородской области", () => {
    const orders = collegePlansForYear(2027).filter(({ plan }) =>
      plan.source.url.startsWith("https://minobr.nobl.ru/"),
    );
    const groups = orders.flatMap(({ plan }) => plan.groups);
    expect(orders).toHaveLength(38);
    expect(groups).toHaveLength(270);
    expect(budgetTotal(groups)).toBe(8864);
    expect(budgetTotal(groups.filter((g) => g.form === "Заочная"))).toBe(381);
    expect(
      groups.every((g) => g.afterGrade === null && g.nonBudgetPlaces === null),
    ).toBe(true);
    // Two entries labelled 25.1.1 in the source identify different professions.
    const industry = getCollegeAdmissions("college-110680", 2027)!.plan;
    expect(industry.groups.slice(0, 2).map((g) => g.code)).toEqual([
      "08.01.28",
      "13.01.10",
    ]);
    expect(budgetTotal(industry.groups)).toBe(612);
    expect(
      getCollegeAdmissions("college-105266", 2027)!.plan.additionalSources?.[0]
        .section,
    ).toContain("переименовании");
    const sechenovo = getCollegeAdmissions("college-105272", 2027)!.plan;
    expect(sechenovo.groups.map((g) => g.code)).toEqual([
      "13.01.10",
      "43.01.09",
      "35.02.16",
    ]);
    expect(budgetTotal(sechenovo.groups)).toBe(77);
    expect(getCollegeAdmissions("college-110472", 2027)).toBeUndefined();
    expect(
      getCollegeAdmissions("college-105258", 2027)!.plan.groups,
    ).toMatchObject([
      { code: "49.02.01", form: "Очная", afterGrade: null, budgetPlaces: 40 },
    ]);
  });

  it("не объединяет названные в приказе филиалы между собой или с головной площадкой", () => {
    let matched = 0;
    for (const [slug, branch, city, full, distance] of [
      ["college-105221", "Краснобаковский филиал", "пгт. Красные Баки", 52, 25],
      ["college-105237", "Гагинский филиал", "с. Гагино", 50, null],
      ["college-105265", "Вадский филиал", "с. Вад", 77, null],
      ["college-110470", "Тонкинский филиал", "пгт. Тонкино", 50, 25],
      ["college-110470", "Шарангский филиал", "пгт. Шаранга", 76, null],
    ] as const) {
      const entry = getCollegeAdmissions(slug, 2027)!;
      const { plan } = entry;
      const rows = plan.groups.filter((g) => g.campus === branch);
      expect(
        branchesByHead.get(slug)?.find((b) => b.name.startsWith(branch))?.city,
      ).toBe(city);
      expect(budgetTotal(rows.filter((g) => g.form === "Очная"))).toBe(full);
      expect(budgetTotal(rows.filter((g) => g.form === "Заочная"))).toBe(
        distance,
      );
      const selected = filteredCollegeAdmissions(entry, { city });
      expect(selected?.plan.groups).toEqual(rows);
      matched += selected!.plan.groups.length;
      for (const grade of [9, 11] as const)
        expect(hasCollegeIntake(slug, 2027, { city, grade })).toBe(false);
    }
    expect(matched).toBe(14);
    const { plan } = getCollegeAdmissions("college-110470", 2027)!;
    const head = { slug: "college-110470", city: "Шахунья" };
    expect(collegePlanGroupCity(head, plan, null)).toBeNull();
    expect(collegePlanGroupCity(head, plan, "Вадский филиал")).toBeNull();
    expect(
      collegePlanGroupCity(head, { ...plan, year: 2026 }, "Тонкинский филиал"),
    ).toBeNull();
    expect(
      hasCollegeIntake("college-110470", 2027, {
        city: "Шахунья",
        code: "39.02.01",
      }),
    ).toBe(false);
  });

  it("разделяет бюджет медколледжей Нижегородской области по классам и форме в 2027 году", () => {
    const nizhny = getCollegeAdmissions("college-105285", 2027)!;
    const arzamas = getCollegeAdmissions("college-105280", 2027)!;
    for (const [entry, total, ninth, eleventh, part] of [
      [nizhny, 690, 375, 315, 125],
      [arzamas, 325, 225, 100, 50],
    ] as const) {
      const { groups } = entry.plan;
      expect(budgetTotal(groups)).toBe(total);
      expect(budgetTotal(groups.filter((g) => g.afterGrade === 9))).toBe(ninth);
      expect(budgetTotal(groups.filter((g) => g.afterGrade === 11))).toBe(
        eleventh,
      );
      expect(groups.filter((g) => g.form === "Очно-заочная")).toMatchObject([
        { code: "34.02.01", afterGrade: 11, budgetPlaces: part },
      ]);
      expect(
        hasCollegeIntake(entry.slug, 2027, { grade: 9, form: "part" }),
      ).toBe(false);
      expect(hasCollegeIntake(entry.slug, 2027, { funding: "paid" })).toBe(
        false,
      );
      expect(
        hasCollegeIntake(entry.slug, 2027, {
          city: entry === nizhny ? "Нижний Новгород" : "Арзамас",
        }),
      ).toBe(false);
    }
    expect(nizhny.plan.groups.find((g) => g.code === "34.02.02")).toMatchObject(
      {
        title: expect.stringContaining("по зрению"),
        afterGrade: 11,
        budgetPlaces: 15,
      },
    );
  });

  it("учитывает места Минсельхоза в людях и не предполагает класс поступления", () => {
    const ardatov = getCollegeAdmissions("college-105210", 2027)!;
    const rabotki = getCollegeAdmissions("college-105268", 2027)!;
    for (const entry of [ardatov, rabotki]) {
      expect(budgetTotal(entry.plan.groups)).toBe(175);
      expect(entry.plan.groups.every((g) => g.afterGrade === null)).toBe(true);
      expect(
        budgetTotal(entry.plan.groups.filter((g) => g.form === "Заочная")),
      ).toBe(entry === ardatov ? 25 : 50);
      expect(
        hasCollegeIntake(entry.slug, 2027, { code: "35.02.05", form: "full" }),
      ).toBe(entry === rabotki);
    }
    expect(
      rabotki.plan.groups.filter((g) => g.code === "38.02.01"),
    ).toMatchObject([
      { form: "Очная", budgetPlaces: 25 },
      { form: "Заочная", budgetPlaces: 25 },
    ]);
  });

  it("привязывает приказы Нижегородской области к организации, году и проверенным строкам", () => {
    for (const slug of ["college-105285", "college-105268"]) {
      const entry = getCollegeAdmissions(slug, 2027)!;
      const { plan } = entry;
      const accepts = (row: unknown) =>
        collegeAdmissionsSchema.safeParse({ schemaVersion: 1, colleges: [row] })
          .success;
      expect(accepts(entry)).toBe(true);
      expect(accepts({ ...entry, slug: "college-105280" })).toBe(false);
      for (const change of [
        { year: 2026 },
        { source: { ...plan.source, sha256: "0".repeat(64) } },
        {
          source: {
            ...plan.source,
            url: plan.source.url.replace(/#page=\d/, "#page=4"),
          },
        },
        { additionalSources: [plan.source] },
      ]) {
        expect(accepts({ ...entry, plan: { ...plan, ...change } })).toBe(false);
      }
      for (const change of [
        { afterGrade: 9 },
        { campus: "Нижний Новгород" },
        { budgetPlaces: 1 },
        { nonBudgetPlaces: 1 },
      ]) {
        const row = structuredClone(entry);
        Object.assign(row.plan.groups[0], change);
        expect(accepts(row)).toBe(false);
      }
    }
  });

  it("сохраняет город из справочника без плана при открытии чужой карточки", () => {
    const filters = collegeFilters({ city: "Томск" });
    expect(filters.city).toBe("Томск");
    expect(filteredCollegeAdmissions(spask, filters)).toBeUndefined();
  });

  it("проверяет класс и площадки в годовых планах Подмосковья", () => {
    const oz = "college-104883";
    const korolev = "college-104887";
    for (const slug of [oz, korolev]) {
      expect(getCollegeAdmissionYears(slug)).toEqual([2027, 2026]);
      expect(
        hasCollegeIntake(slug, 2027, {
          city: slug === oz ? "Куровское" : "Ивантеевка",
        }),
      ).toBe(false);
    }
    const first = getCollegeAdmissions(oz, 2026)!.plan.groups;
    expect(first).toHaveLength(16);
    expect(budgetTotal(first)).toBe(400);
    expect(
      first.every((g) => g.afterGrade === 9 && g.code !== "25.02.05"),
    ).toBe(true);
    expect(hasCollegeIntake(oz, 2026, { city: "Куровское", grade: 9 })).toBe(
      true,
    );
    const second = getCollegeAdmissions(korolev, 2026)!.plan.groups;
    expect(second).toHaveLength(33);
    expect(budgetTotal(second)).toBe(875);
    expect(hasCollegeIntake(korolev, 2026, { grade: 9 })).toBe(false);
    for (const city of ["Ивантеевка", "Королев", "Пушкино", "Правдинский"]) {
      expect(hasCollegeIntake(korolev, 2026, { city })).toBe(true);
    }
  });

  it("отделяет план Каменского техникума от заявлений и спорной профессии", () => {
    const groups = getCollegeAdmissions("college-102293", 2026)!.plan.groups;
    expect(groups).toHaveLength(8);
    expect(budgetTotal(groups)).toBe(200);
    expect(
      groups.flatMap((g) =>
        g.nonBudgetPlaces === null ? [] : [g.nonBudgetPlaces],
      ),
    ).toEqual([30]);
    expect(groups.some((g) => g.code === "15.01.05")).toBe(false);
  });

  it("keeps the Moscow Region sports schools separate and ignores the next page number", () => {
    const third = getCollegeAdmissions("college-104948", 2027)!;
    const fourth = getCollegeAdmissions("college-104951", 2027)!;
    const fifth = getCollegeAdmissions("college-104949", 2027)!;
    expect(third.plan.groups).toMatchObject([
      { code: "49.02.01", form: "Очная", afterGrade: null, budgetPlaces: 85 },
    ]);
    expect(fourth.plan.groups).toMatchObject([
      { code: "49.02.01", form: "Очная", afterGrade: null, budgetPlaces: 92 },
      { code: "49.02.01", form: "Заочная", afterGrade: null, budgetPlaces: 5 },
    ]);
    expect(fifth.plan.groups).toMatchObject([
      { code: "49.02.01", form: "Очная", afterGrade: null, budgetPlaces: 30 },
    ]);
    expect(
      hasCollegeIntake(fourth.slug, 2027, {
        form: "distance",
        funding: "budget",
      }),
    ).toBe(true);
    expect(hasCollegeIntake(third.slug, 2027, { form: "distance" })).toBe(
      false,
    );
    const accepts = (row: unknown) =>
      collegeAdmissionsSchema.safeParse({ schemaVersion: 1, colleges: [row] })
        .success;
    expect(accepts({ ...third, slug: fourth.slug })).toBe(false);
    for (const change of [
      { sha256: "0".repeat(64) },
      { url: third.plan.source.url.replace("#page=3", "#page=4") },
      { url: third.plan.source.url.replace("18533197", "18347761") },
    ]) {
      const source = { ...third.plan.source, ...change };
      expect(accepts({ ...third, plan: { ...third.plan, source } })).toBe(
        false,
      );
    }
  });

  it("uses only the 2027 regional medical intake by grade and study form", () => {
    const slug = "college-110820";
    expect(getCollegeAdmissionYears(slug)).toEqual([2027, 2026]);
    const entry = getCollegeAdmissions(slug, 2027)!;
    const { groups } = entry.plan;
    expect(groups).toHaveLength(7);
    expect(budgetTotal(groups)).toBe(3250);
    expect(budgetTotal(groups.filter((g) => g.afterGrade === 9))).toBe(2625);
    expect(budgetTotal(groups.filter((g) => g.afterGrade === 11))).toBe(625);
    expect(budgetTotal(groups.filter((g) => g.form === "Очно-заочная"))).toBe(
      325,
    );
    expect(groups.filter((g) => g.code === "31.02.01")).toMatchObject([
      { form: "Очная", afterGrade: 9, budgetPlaces: 1300 },
      { form: "Очная", afterGrade: 11, budgetPlaces: 250 },
      { form: "Очно-заочная", afterGrade: 11, budgetPlaces: 100 },
    ]);
    expect(
      groups.every(
        (g) =>
          g.nonBudgetPlaces === null &&
          g.campus === null &&
          g.durationMonths === null &&
          g.tuitionRoubles === null,
      ),
    ).toBe(true);
    expect(
      hasCollegeIntake(slug, 2027, {
        grade: 11,
        form: "part",
        funding: "budget",
      }),
    ).toBe(true);
    expect(hasCollegeIntake(slug, 2027, { grade: 9, form: "part" })).toBe(
      false,
    );
    expect(hasCollegeIntake(slug, 2027, { city: "Москва" })).toBe(false);
    expect(hasCollegeIntake(slug, 2027, { city: "Дмитров" })).toBe(false);
    expect(hasCollegeIntake(slug, 2027, { funding: "paid" })).toBe(false);
    expect(hasCollegeIntake(slug, 2026, { funding: "paid" })).toBe(true);
    const changed = structuredClone(entry);
    changed.plan.groups[0].budgetPlaces = 825;
    expect(
      collegeAdmissionsSchema.safeParse({
        schemaVersion: 1,
        colleges: [changed],
      }).success,
    ).toBe(false);
  });

  it("uses the five Podmoskovye sites instead of adding the regional totals twice", () => {
    const { plan } = getCollegeAdmissions("college-111197", 2027)!;
    expect(plan.source.url).toBe(
      "https://klincollege.ru/abitur/priemnaya-komissiya/",
    );
    expect(plan.additionalSources?.[0].url).toBe(
      "https://mo.mosreg.ru/download/document/18347761#page=8",
    );
    expect(plan.groups).toHaveLength(55);
    expect(
      plan.groups.every(
        (g) => g.form === "Очная" && g.afterGrade === 9 && !!g.durationMonths,
      ),
    ).toBe(true);
    const budget = plan.groups.filter((g) => g.budgetPlaces !== null);
    expect(budget).toHaveLength(49);
    expect(new Set(budget.map((g) => g.code)).size).toBe(29);
    expect(budgetTotal(budget)).toBe(1275);
    expect(budgetTotal(budget.filter((g) => g.code.includes(".01.")))).toBe(
      400,
    );
    expect(budgetTotal(budget.filter((g) => g.code.includes(".02.")))).toBe(
      875,
    );
    const paid = plan.groups.filter((g) => g.nonBudgetPlaces !== null);
    expect(paid).toHaveLength(6);
    expect(
      paid.every((g) => g.nonBudgetPlaces === 25 && g.budgetPlaces === null),
    ).toBe(true);
    for (const [town, seats, feeSeats] of [
      ["Козино", 150, 25],
      ["Менделеево", 75, 50],
      ["Лобня", 275, 25],
      ["Клин", 450, 25],
      ["Химки", 325, 25],
    ] as const) {
      expect(budgetTotal(budget.filter((g) => g.campus === town))).toBe(seats);
      expect(
        paid
          .filter((g) => g.campus === town)
          .reduce((sum, g) => sum + g.nonBudgetPlaces!, 0),
      ).toBe(feeSeats);
    }
    expect(hasCollegeIntake("college-111197", 2027, { grade: 11 })).toBe(false);
  });

  it("counts Moscow Region's two amended 2027 tables once and excludes unresolved totals", () => {
    const orders = collegePlansForYear(2027).filter(({ plan }) =>
      plan.source.url.startsWith(
        "https://mo.mosreg.ru/download/document/18347761#page=",
      ),
    );
    expect(orders).toHaveLength(36);
    const groups = orders.flatMap(({ plan }) => plan.groups);
    expect(groups).toHaveLength(622);
    // Two institutions outside the directory, two universities one conflicting row, and Podmoskovye's separately verified sites.
    expect(budgetTotal(groups.filter((g) => g.code.includes(".02.")))).toBe(
      17644 - 125 - 275 - 750 - 225 - 875,
    );
    expect(budgetTotal(groups.filter((g) => g.code.includes(".01.")))).toBe(
      5471 - 75 - 175 - 75 - 78 - 400,
    );
    expect(
      groups.every(
        (g) =>
          g.form === "Очная" &&
          g.afterGrade === null &&
          g.nonBudgetPlaces === null &&
          g.tuitionRoubles === null,
      ),
    ).toBe(true);
    const energy = getCollegeAdmissions("college-112831", 2027)!.plan;
    expect(energy.groups.some((g) => g.code === "15.01.05")).toBe(false);
    expect(budgetTotal(energy.groups)).toBe(2050);
    const moscovia = getCollegeAdmissions("college-104890", 2027)!.plan;
    expect(moscovia.groups.filter((g) => g.code === "40.02.02")).toMatchObject([
      { form: "Очная", budgetPlaces: 50, afterGrade: null },
    ]);
    const polytechnic = getCollegeAdmissions("college-666671182", 2027)!.plan;
    expect(budgetTotal(polytechnic.groups)).toBe(1221);
    expect(polytechnic.additionalSources?.[0].url).toBe(
      "https://politeh-mo.ru/sveden/common/",
    );
  });

  it("keeps the previous grade-specific intake separate from the regional totals", () => {
    const slug = "college-104958";
    expect(getCollegeAdmissionYears(slug)).toEqual([2027, 2026]);
    const current = getCollegeAdmissions(slug)!;
    expect(budgetTotal(current.plan.groups)).toBe(465);
    expect(
      current.plan.groups.find((g) => g.code === "18.02.14"),
    ).toMatchObject({
      afterGrade: null,
      form: "Очная",
      budgetPlaces: 25,
      nonBudgetPlaces: null,
    });
    expect(
      hasCollegeIntake(slug, 2027, { funding: "budget", code: "18.02.14" }),
    ).toBe(true);
    for (const grade of [9, 11] as const) {
      expect(hasCollegeIntake(slug, 2027, { grade })).toBe(false);
    }
    expect(hasCollegeIntake(slug, 2027, { funding: "paid" })).toBe(false);
    expect(hasCollegeIntake(slug, 2026, { funding: "paid" })).toBe(true);
  });

  it("pins the Moscow Region order to its edition, institution and pages", () => {
    const entry = getCollegeAdmissions("college-104958", 2027)!;
    const { plan } = entry;
    const accepts = (row: unknown) =>
      collegeAdmissionsSchema.safeParse({ schemaVersion: 1, colleges: [row] })
        .success;
    expect(accepts(entry)).toBe(true);
    for (const patch of [
      { afterGrade: 9 },
      { campus: "Воскресенск" },
      { budgetPlaces: 1 },
      { nonBudgetPlaces: 10 },
    ]) {
      const groups = [{ ...plan.groups[0], ...patch }, ...plan.groups.slice(1)];
      expect(accepts({ ...entry, plan: { ...plan, groups } })).toBe(false);
    }
    expect(accepts({ ...entry, slug: "college-110674" })).toBe(false);
    expect(accepts({ ...entry, plan: { ...plan, year: 2026 } })).toBe(false);
    for (const change of [
      { kind: "html" },
      { url: plan.source.url.replace("#page=5", "#page=6") },
      { url: plan.source.url.replace("18347761", "18347762") },
      { sha256: "0".repeat(64) },
      { section: plan.source.section.replace("5–6, 31", "5–6, 32") },
    ]) {
      const source = { ...plan.source, ...change };
      expect(accepts({ ...entry, plan: { ...plan, source } })).toBe(false);
    }
  });

  it("matches the Petersburg finance and technology rates by form and grade", () => {
    const slug = "college-110583";
    const { plan } = getCollegeAdmissions(slug, 2026)!;
    expect(plan.groups).toHaveLength(17);
    expect(budgetTotal(plan.groups)).toBeNull();
    expect(
      budgetTotal(plan.groups.filter((g) => g.budgetPlaces !== null)),
    ).toBe(300);
    expect(plan.tuitionPeriod).toBe("year");
    const paid = plan.groups.filter((g) => g.nonBudgetPlaces !== null);
    expect(paid).toHaveLength(10);
    expect(paid.every((g) => g.tuitionRoubles !== null)).toBe(true);
    expect(paid.reduce((sum, g) => sum + g.nonBudgetPlaces!, 0)).toBe(275);
    expect(plan.groups.filter((g) => g.code === "08.02.01")).toMatchObject([
      { afterGrade: 9, form: "Очная", budgetPlaces: 50, tuitionRoubles: null },
      { afterGrade: 11, form: "Очная", budgetPlaces: 25, tuitionRoubles: null },
      {
        afterGrade: 11,
        form: "Заочная",
        budgetPlaces: null,
        nonBudgetPlaces: 25,
        tuitionRoubles: 104000,
      },
    ]);
    expect(getCollegeAdmissions(slug, 2027)).toBeUndefined();
  });

  it("counts Petrovsky's mixed-entry distance groups once and keeps rates specific to each profile", () => {
    const slug = "college-109963";
    const { plan } = getCollegeAdmissions(slug, 2026)!;
    expect(plan.groups).toHaveLength(74);
    expect(budgetTotal(plan.groups)).toBeNull();
    expect(
      budgetTotal(plan.groups.filter((g) => g.budgetPlaces !== null)),
    ).toBe(1039);
    expect(plan.tuitionPeriod).toBe("year");
    expect(plan.groups.filter((g) => g.tuitionRoubles !== null)).toHaveLength(
      24,
    );
    const mixed = plan.groups.filter((g) => g.afterGrade === null);
    expect(mixed).toHaveLength(11);
    expect(
      mixed.every(
        (g) =>
          g.form === "Заочная" &&
          g.tuitionRoubles === null &&
          g.note?.includes("СПО"),
      ),
    ).toBe(true);
    expect(mixed.reduce((sum, g) => sum + (g.nonBudgetPlaces ?? 0), 0)).toBe(
      235,
    );
    expect(
      plan.groups.reduce((sum, g) => sum + (g.nonBudgetPlaces ?? 0), 0),
    ).toBe(925);
    expect(
      plan.groups.filter(
        (g) =>
          g.code === "43.02.16" && g.form === "Заочная" && g.afterGrade === 9,
      ),
    ).toMatchObject([
      {
        profile: "предоставление туроператорских и турагентских услуг",
        tuitionRoubles: null,
      },
      { profile: "предоставление гостиничных услуг", tuitionRoubles: 87500 },
    ]);
    expect(
      plan.groups.filter((g) => g.code === "43.02.17" && g.afterGrade === 9),
    ).toMatchObject([
      {
        profile: "парикмахерские услуги",
        budgetPlaces: 50,
        nonBudgetPlaces: 0,
      },
      {
        profile: "визаж",
        budgetPlaces: 0,
        nonBudgetPlaces: 25,
        tuitionRoubles: 217000,
      },
    ]);
    expect(getCollegeAdmissions(slug, 2027)).toBeUndefined();
  });

  it("reconciles all coded rows of Murmansk order 295 by study form", () => {
    const rows = collegePlansForYear(2026).filter(({ plan }) =>
      plan.source.section.startsWith("Приказ Минобрнауки Мурманской области"),
    );
    expect(rows).toHaveLength(16);
    const groups = rows.flatMap(({ plan }) => plan.groups);
    // The scan omits codes for 175 Kola transport and 15 design places.
    expect(budgetTotal(groups)).toBe(3924 - 175 - 15);
    expect(budgetTotal(groups.filter((g) => g.form === "Очная"))).toBe(3452);
    expect(budgetTotal(groups.filter((g) => g.form === "Очно-заочная"))).toBe(
      35,
    );
    expect(budgetTotal(groups.filter((g) => g.form === "Заочная"))).toBe(247);
    const med = getCollegeAdmissions("college-105160", 2026)!.plan;
    expect(med.groups.filter((g) => g.code === "34.02.01")).toMatchObject([
      { afterGrade: null, form: "Очная", budgetPlaces: 190 },
      { afterGrade: null, form: "Очно-заочная", budgetPlaces: 20 },
    ]);
    const ap = getCollegeAdmissions("college-105141", 2026)!.plan;
    expect(ap.tuitionPeriod).toBe("year");
    expect(ap.groups.filter((g) => g.code === "13.02.13")).toMatchObject([
      { afterGrade: 9, form: "Очная", budgetPlaces: 25, tuitionRoubles: null },
      {
        afterGrade: 11,
        form: "Заочная",
        budgetPlaces: 0,
        tuitionRoubles: 70200,
      },
    ]);
    expect(getCollegeAdmissions("college-105141", 2027)).toBeUndefined();
  });

  it("counts the four extra Kamyshlov fee-paying places once, only in 2026", () => {
    const slug = "college-106769";
    const { groups } = getCollegeAdmissions(slug, 2026)!.plan;
    expect(groups).toHaveLength(7);
    expect(groups.filter((g) => g.code === "44.02.02")).toMatchObject([
      { afterGrade: 9, budgetPlaces: 25, nonBudgetPlaces: 5 },
      { afterGrade: 11, budgetPlaces: 25, nonBudgetPlaces: 5 },
    ]);
    expect(groups.filter((g) => g.code === "54.02.02")).toMatchObject([
      { afterGrade: 11, budgetPlaces: null, nonBudgetPlaces: 4 },
    ]);
    expect(getCollegeAdmissions(slug, 2027)).toBeUndefined();
  });

  it("keeps Selizharovo separate and counts the Tula art college seats once per specialty", () => {
    const tver = getCollegeAdmissions("college-107125", 2026)!.plan;
    const branch = tver.groups.filter((g) => g.campus === "Селижарово");
    expect(branch).toHaveLength(2);
    expect(budgetTotal(branch)).toBe(50);
    const tula = getCollegeAdmissions("college-107279", 2026)!.plan;
    expect(tula.groups).toHaveLength(7);
    expect(budgetTotal(tula.groups)).toBe(87);
  });

  it("takes seats instead of applications or vocational courses in Bilibino and Cheboksary", () => {
    const bilibino = getCollegeAdmissions("college-112816", 2026)!.plan;
    expect(bilibino.groups).toHaveLength(3);
    expect(budgetTotal(bilibino.groups)).toBe(65);
    const arts = getCollegeAdmissions("college-102193", 2026)!.plan;
    expect(budgetTotal(arts.groups)).toBe(40);
    expect(
      arts.groups.every((g) => g.selection === "Рисунок, живопись, композиция"),
    ).toBe(true);
    const technical = getCollegeAdmissions("college-100486", 2026)!.plan;
    expect(budgetTotal(technical.groups)).toBe(975);
    expect(technical.groups.filter((g) => g.code === "15.01.38")).toMatchObject(
      [
        { afterGrade: 9, durationMonths: 22, budgetPlaces: 50 },
        { afterGrade: 11, durationMonths: 10, budgetPlaces: 25 },
      ],
    );
  });

  it("keeps the Samara technician's two study modes and explicit contract closure in 2026", () => {
    const slug = "college-106445";
    const { groups } = getCollegeAdmissions(slug, 2026)!.plan;
    expect(groups).toHaveLength(11);
    expect(groups.every((group) => group.nonBudgetPlaces === 0)).toBe(true);
    expect(groups.filter((group) => group.code === "15.02.16")).toMatchObject([
      { afterGrade: 11, form: "Заочная", budgetPlaces: 15, durationMonths: 46 },
      { afterGrade: 9, form: "Очная", budgetPlaces: 50, durationMonths: 42 },
    ]);
    expect(getCollegeAdmissions(slug, 2027)).toBeUndefined();
  });

  it("keeps general vocational courses out of the three Rtishchevo diploma programmes", () => {
    const { plan } = getCollegeAdmissions("college-112316", 2026)!;
    expect(plan.groups).toHaveLength(3);
    expect(budgetTotal(plan.groups)).toBe(75);
    expect(plan.groups.every((group) => group.afterGrade === 9)).toBe(true);
    expect(plan.additionalSources?.[0].section).toContain("2026/27");
  });

  it("distinguishes blank cells from zero and preserves the 11th grade intake on Sakhalin", () => {
    const medical = getCollegeAdmissions("college-102948", 2026)!.plan.groups;
    expect(medical.find((group) => group.code === "31.02.02")).toMatchObject({
      afterGrade: 9,
      budgetPlaces: null,
      nonBudgetPlaces: 25,
    });
    const { groups } = getCollegeAdmissions("college-106655", 2026)!.plan;
    expect(groups.filter((group) => group.afterGrade === 11)).toMatchObject([
      {
        code: "43.02.15",
        form: "Заочная",
        budgetPlaces: 0,
        nonBudgetPlaces: 20,
      },
    ]);
  });

  it("uses the Petersburg academy's separate grade, form, exam and price documents", () => {
    const { plan } = getCollegeAdmissions("college-109955", 2026)!;
    expect(plan.additionalSources).toHaveLength(5);
    expect(plan.groups).toHaveLength(43);
    expect(
      plan.groups.filter((g) => g.code === "08.02.01" && g.afterGrade === 11),
    ).toMatchObject([
      {
        form: "Очная",
        durationMonths: 34,
        budgetPlaces: 100,
        nonBudgetPlaces: 40,
        tuitionRoubles: 326000,
      },
      {
        form: "Очно-заочная",
        durationMonths: 35,
        budgetPlaces: 25,
        nonBudgetPlaces: null,
        tuitionRoubles: null,
      },
      {
        form: "Заочная",
        durationMonths: 39,
        budgetPlaces: null,
        nonBudgetPlaces: 140,
        tuitionRoubles: 80000,
      },
    ]);
    expect(
      plan.groups
        .filter((g) => g.selection === "Тест по ботанике")
        .map((g) => g.afterGrade),
    ).toEqual([9, 11]);
    expect(plan.groups.filter((g) => g.tuitionRoubles !== null)).toHaveLength(
      42,
    );
  });

  it("retains Kazan tariffs without spreading a shared total across both entry grades", () => {
    const { plan } = getCollegeAdmissions("college-111074", 2026)!;
    expect(plan.groups).toHaveLength(12);
    for (const group of plan.groups) {
      expect(group.nonBudgetPlaces).toBeNull();
      expect(group.budgetPlaces).toBeNull();
      expect(group.tuitionRoubles).toBe(group.form === "Очная" ? 64000 : 53000);
      expect(group.selection?.includes("ОГЭ")).toBe(group.afterGrade === 9);
    }
    const neftekamsk = getCollegeAdmissions("college-101035", 2026)!.plan;
    expect(
      neftekamsk.groups.filter((g) => g.code === "09.02.09"),
    ).toMatchObject([
      {
        form: "Очная",
        afterGrade: 9,
        nonBudgetPlaces: 25,
        tuitionRoubles: 70000,
      },
      {
        form: "Заочная",
        afterGrade: 11,
        nonBudgetPlaces: 15,
        tuitionRoubles: 43000,
      },
    ]);
    expect(
      neftekamsk.groups
        .filter((g) => g.nonBudgetPlaces === null)
        .every((g) => g.tuitionRoubles === null),
    ).toBe(true);
  });

  it("counts only KIU groups with a matching campus, grade and study form", () => {
    const { groups } = getCollegeAdmissions("college-666669062", 2026)!.plan;
    expect(groups).toHaveLength(135);
    expect(budgetTotal(groups)).toBe(0);
    const seats = Map.groupBy(groups, (g) => g.campus ?? "");
    expect(
      Object.fromEntries(
        Array.from(seats, ([campus, rows]) => [
          campus,
          rows.reduce((total, g) => total + (g.nonBudgetPlaces ?? 0), 0),
        ]),
      ),
    ).toEqual({
      Казань: 2315,
      Альметьевск: 730,
      Бугульма: 350,
      "Набережные Челны": 1515,
      Нижнекамск: 455,
      Чистополь: 475,
    });
    const partTime = seats
      .get("Нижнекамск")!
      .filter((g) => g.form === "Заочная");
    expect(partTime.filter((g) => g.code === "38.02.03")).toMatchObject([
      { afterGrade: 9, nonBudgetPlaces: 20 },
    ]);
    expect(partTime.some((g) => g.code === "38.02.06")).toBe(false);
    expect(getCollegeAdmissions("college-666669062", 2027)).toBeUndefined();
  });

  it("separates campuses, fees, exams and applicant counts in the regional plans", () => {
    const construction = getCollegeAdmissions("college-105438", 2026)!.plan;
    expect(
      construction.groups.filter(
        (g) => g.campus === "Искитим" && g.code === "08.02.09",
      ),
    ).toMatchObject([
      { form: "Очная", budgetPlaces: 50, tuitionRoubles: null },
      { form: "Очно-заочная", nonBudgetPlaces: 20, tuitionRoubles: 75000 },
    ]);
    const medical = getCollegeAdmissions("college-106115", 2026)!.plan;
    expect(
      medical.groups.filter((g) => g.selection?.includes("психологическое")),
    ).toHaveLength(4);
    expect(medical.groups.find((g) => g.code === "33.02.01")).toMatchObject({
      selection: null,
      budgetPlaces: null,
      nonBudgetPlaces: 25,
    });
    const north = getCollegeAdmissions("college-110029", 2026)!.plan;
    expect(north.groups[0]).toMatchObject({
      budgetPlaces: 25,
      nonBudgetPlaces: 10,
      afterGrade: null,
    });
    expect(budgetTotal(north.groups)).toBe(125);
  });

  it("matches the first-year tariff to each Moscow intake by grade and study form", () => {
    const { plan } = getCollegeAdmissions("college-666666767", 2026)!;
    expect(plan.additionalSources?.[0]?.section).toContain("128-2026");
    expect(plan.tuitionPeriod).toBe("first_year");
    expect(plan.groups).toHaveLength(22);
    expect(plan.groups.reduce((n, g) => n + (g.nonBudgetPlaces ?? 0), 0)).toBe(
      560,
    );
    expect(plan.groups.filter((g) => g.code === "09.01.03")).toMatchObject([
      {
        afterGrade: 9,
        tuitionRoubles: 130000,
        nonBudgetPlaces: 25,
        durationMonths: 22,
      },
      {
        afterGrade: 11,
        tuitionRoubles: 150000,
        nonBudgetPlaces: 30,
        durationMonths: 10,
      },
    ]);
    const correspondence = plan.groups.filter((g) => g.form === "Заочная");
    expect(correspondence).toHaveLength(6);
    expect(
      correspondence.every(
        (g) => g.afterGrade === 11 && g.tuitionRoubles === 75000,
      ),
    ).toBe(true);
    expect(budgetTotal(plan.groups)).toBeNull();
  });

  it("keeps college-wide medical seats separate from branches and omits conflicting paid totals", () => {
    const entry = getCollegeAdmissions("college-110820", 2026)!;
    const { plan } = entry;
    expect(plan.additionalSources).toHaveLength(2);
    expect(plan.groups).toHaveLength(12);
    expect(plan.groups.every((g) => g.campus === null)).toBe(true);
    expect(budgetTotal(plan.groups)).toBe(3200);
    expect(
      plan.groups
        .filter((g) => g.nonBudgetPlaces !== null)
        .reduce((n, g) => n + g.nonBudgetPlaces!, 0),
    ).toBe(495);
    expect(
      plan.groups
        .filter((g) => g.code === "31.02.01" && g.form === "Очная")
        .every((g) => g.nonBudgetPlaces === null),
    ).toBe(true);
    const apply = (source: unknown) =>
      collegeAdmissionsSchema.safeParse({
        schemaVersion: 1,
        colleges: [
          { ...entry, plan: { ...plan, additionalSources: [source] } },
        ],
      }).success;
    expect(apply(plan.source)).toBe(false);
    expect(apply({ ...plan.source, url: plan.source.url + "#section" })).toBe(
      false,
    );
    expect(
      apply({ ...plan.source, url: "https://mocomk.ru/test", sha256: "" }),
    ).toBe(false);
    expect(
      apply({ ...plan.source, url: "https://another-college.example/" }),
    ).toBe(false);
    expect(apply({ ...plan.source, url: "https://mocomk.ru:8080/a.pdf" })).toBe(
      false,
    );
    expect(
      apply({ ...plan.source, url: "https://guest@mocomk.ru/a.pdf" }),
    ).toBe(false);
    expect(
      apply({
        ...plan.source,
        url: "https://mocomk.ru/pending",
        status: "draft",
      }),
    ).toBe(false);
  });

  it("keeps profiles separate when they share the code, city and form", () => {
    const entry = getCollegeAdmissions("college-111256", 2026)!;
    const groups = entry.plan.groups.filter(
      (group) => group.code === "43.02.17",
    );
    expect(groups).toHaveLength(3);
    expect(
      groups.find((group) => group.profile === "Эстетическая косметология"),
    ).toMatchObject({
      budgetPlaces: 25,
      nonBudgetPlaces: 5,
      tuitionRoubles: 91300,
      selection: "Рисунок",
    });
    expect(
      groups.find((group) => group.profile === "Визаж и стилистика"),
    ).toMatchObject({
      budgetPlaces: null,
      nonBudgetPlaces: 30,
      selection: null,
    });
    const first = groups[0];
    const parse = (profiles: unknown[]) =>
      collegeAdmissionsSchema.safeParse({
        schemaVersion: 1,
        colleges: [{ ...entry, plan: { ...entry.plan, groups: profiles } }],
      }).success;
    expect(parse(groups)).toBe(true);
    expect(parse([first, { ...first, budgetPlaces: 1 }])).toBe(false);
    expect(parse([first, { ...first, profile: "  " }])).toBe(false);
  });

  it("distinguishes campuses and keeps historic and adaptive training outside SPO plans", () => {
    const noginsk = getCollegeAdmissions("college-104925", 2026)!.plan;
    expect(
      noginsk.groups.filter(({ code }) => code === "40.02.04"),
    ).toMatchObject([
      { campus: "Ногинск", nonBudgetPlaces: 50 },
      { campus: "Балашиха", nonBudgetPlaces: 25 },
    ]);
    const novouralsk = getCollegeAdmissions("college-110738", 2026)!.plan;
    expect(novouralsk.groups).toHaveLength(12);
    expect(budgetTotal(novouralsk.groups)).toBe(300);
    expect(getCollegeAdmissions("college-106796", 2027)).toBeUndefined();
    expect(
      getCollegeAdmissions("college-102718", 2026)!.plan.groups.some(
        (g) => g.code === "25.02.28",
      ),
    ).toBe(false);
    expect(
      getCollegeAdmissions("college-103316", 2026)!.plan.groups.find(
        (g) => g.code === "31.02.05",
      ),
    ).toMatchObject({
      budgetPlaces: null,
      nonBudgetPlaces: 25,
      selection: "Лепка из пластилина",
    });
  });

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
    const sites = getCollegeAdmissions(
      "college-111121",
      2026,
    )!.plan.groups.filter(({ code }) => code === "09.02.06");
    expect(sites).toMatchObject([
      { campus: expect.stringContaining("Долгое Ледово"), budgetPlaces: 26 },
      { campus: expect.stringContaining("Малопролетарской"), budgetPlaces: 26 },
    ]);
    const egorievsk = getCollegeAdmissions("college-104897", 2026)!.plan.groups;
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
    const plan = getCollegeAdmissions("college-104958", 2026)!.plan;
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
        getCollegeAdmissions(slug, 2026)!.plan.groups.reduce(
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

  it("binds the shared order to its college, pages, year and digest", () => {
    const entry = getCollegeAdmissions("college-105160", 2026)!;
    const { plan } = entry;
    expect(valid(entry)).toBe(true);
    for (const slug of ["college-105144", "college-105159", kotlas.slug]) {
      expect(valid({ ...entry, slug })).toBe(false);
    }
    expect(valid({ ...entry, plan: { ...plan, year: 2027 } })).toBe(false);
    for (const change of [
      { kind: "html" },
      { url: plan.source.url.replace("#page=7", "#page=8") },
      { url: plan.source.url.replace("295", "296") },
      { sha256: "0".repeat(64) },
      { section: "Другая организация" },
    ]) {
      const source = { ...plan.source, ...change };
      expect(valid({ ...entry, plan: { ...plan, source } })).toBe(false);
    }
  });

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
