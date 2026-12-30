import { describe, expect, it } from "vitest";
import { createHash } from "node:crypto";
import review from "@/data-sources/release/2026-12/evidence/2026-12-30-exam-review.json";
import { applyReviewedExams } from "./reviewed-exams";
import { additionalExamKey } from "./exams";
import { baselineCatalog } from "@/lib/catalog/baseline";
import { programListItem } from "@/lib/catalog/program-list";
import { matchProgram } from "./matching";
import { EXAM_SUBJECTS } from "./constants";

const catalog = baselineCatalog();
const get = (slug: string) => catalog.programs.find((p) => p.slug === slug)!;
describe("reviewed contest groups", () => {
  const allExams = {
    id: "synthetic",
    name: "Проверка",
    updatedAt: "2026-12-29T00:00:00Z",
    individualAchievements: 0,
    scores: Object.fromEntries(EXAM_SUBJECTS.map((subject) => [subject, 100])),
    foreignLanguage: "Английский",
  };
  it("оставляет проходной в истории, когда для этой формы нет строки в текущем плане", () => {
    const p = get("madi-09-03-01-zaochnaya");
    expect(p.budgetPlacesValue).toMatchObject({
      value: null,
      status: "not_published",
      year: 2026,
    });
    expect(p.passingScoreValue.value).not.toBeNull();
    for (const card of [p, programListItem(p)]) {
      expect(matchProgram(card, allExams, "budget", 2026)).toMatchObject({
        consideredScore: 300,
        margin: null,
        comparisonMissing: expect.arrayContaining([
          expect.stringContaining("не подтверждён"),
        ]),
      });
    }
  });
  it("сверяет основу оплаты с итогом группы МИИТ без преобразования пропусков в нули", () => {
    for (const [slug, funding] of [
      ["miit-1000014", "budget"],
      ["miit-1000023", "paid"],
    ] as const) {
      const p = get(slug);
      expect(
        p[funding === "paid" ? "paidPlacesValue" : "budgetPlacesValue"],
      ).toMatchObject({ status: "not_applicable", value: null });
      expect(
        matchProgram(p, allExams, funding, 2026).consideredScore,
      ).toBeNull();
    }
  });
  it("сохраняет сумму, но не сравнивает с общим конкурсом, когда все места по квотам", () => {
    const p = get("rea-01-03-05-vshkmis");
    expect(p.quotas.general).toMatchObject({
      value: 0,
      year: 2026,
      status: "verified",
    });
    for (const card of [p, programListItem(p)]) {
      expect(matchProgram(card, allExams, "budget", 2026)).toMatchObject({
        consideredScore: 300,
        margin: null,
        comparisonMissing: expect.arrayContaining([
          expect.stringContaining("основных конкурсных мест"),
        ]),
      });
    }
    const prior = {
      ...p,
      quotas: { ...p.quotas, general: { ...p.quotas.general, year: 2025 } },
    };
    expect(matchProgram(prior, allExams, "budget", 2026).margin).toBe(22);
  });
  it("различает допустимые языки ЕГЭ и сохраняет их в краткой карточке", () => {
    const program = get("spbu-45-03-01-5241");
    for (const card of [program, programListItem(program)]) {
      expect(matchProgram(card, allExams).eligibility).toBe("eligible");
      const missing = matchProgram(card, {
        ...allExams,
        foreignLanguage: undefined,
      });
      expect(missing.consideredScore).toBeNull();
      expect(missing.missing.join(" ")).toContain("выбери иностранный язык");
      expect(
        matchProgram(card, { ...allExams, foreignLanguage: "Китайский" })
          .eligibility,
      ).toBe("ineligible");
    }
  });
  it("не применяет минимумы договорного конкурса к бюджету, когда мест в плане нет", () => {
    const paidOnly = catalog.programs.filter(
      (program) =>
        ["ranepa", "rea", "russia-1771"].includes(program.universitySlug) &&
        program.paidPlaces &&
        (program.budgetPlaces === null || program.budgetPlaces === 0) &&
        program.examRequirements.length > 0 &&
        /приём только на платные|бюджетных мест по (?:программе|группе) нет/i.test(
          program.budgetPlacesValue.note ?? "",
        ),
    );
    expect(paidOnly).toHaveLength(27);
    for (const program of paidOnly) {
      expect(
        matchProgram(program, allExams, "budget").consideredScore,
        program.slug,
      ).toBeNull();
      expect(
        matchProgram(program, allExams, "paid").consideredScore,
        program.slug,
      ).not.toBeNull();
    }
  });
  it("не сравнивает с прошлогодним договором СПбГУ при отсутствии платного набора", () => {
    for (const id of [
      "spbu-02-03-01-5356",
      "spbu-45-03-02-5250",
      "spbu-45-03-02-5195",
    ]) {
      const program = get(id);
      for (const card of [program, programListItem(program)]) {
        expect(matchProgram(card, allExams, "paid", 2026), id).toMatchObject({
          eligibility: "ineligible",
          consideredScore: null,
          margin: null,
        });
        expect(
          matchProgram(card, allExams, "budget", 2026).consideredScore,
        ).not.toBeNull();
      }
      expect(program.paidPlacesValue).toMatchObject({
        value: 0,
        status: "verified",
      });
    }
  });
  it("применяет п. 3.15 правил МФТИ ко всем основаниям поступления", () => {
    const programs = catalog.programs.filter(
      (p) => p.universitySlug === "mipt" && p.paidPlaces,
    );
    expect(programs).toHaveLength(17);
    const comparable = programs.filter(
      (program) => matchProgram(program, allExams, "paid").margin !== null,
    );
    expect(comparable).toHaveLength(12);
    const fpmi = get("mipt-01-03-02-fpmi");
    const below = {
      ...allExams,
      scores: { ...allExams.scores, "Русский язык": 69 },
    };
    expect(matchProgram(fpmi, below, "paid").eligibility).not.toBe("eligible");
    expect(matchProgram(fpmi, allExams, "paid").referenceYear).toBe(2025);
  });
  it("сверяет 11 договорных и 5 общих конкурсов по испытаниям двух лет, не подменяя общий конкурс бюджетной сводкой", () => {
    const { extract, sha256 } = review.sources.sechenov.previous;
    expect(
      createHash("sha256").update(JSON.stringify(extract)).digest("hex"),
    ).toBe(sha256);
    expect(review.rows).toHaveLength(12);
    for (const row of review.rows) {
      const p = get(row.slug);
      if (row.university === "sechenov") {
        expect(
          extract.find((r) => r.code === p.code && r.title === p.title),
        ).toMatchObject({
          subjects: p.examRequirements.map((r) => r.subjects),
          maximum: 100,
        });
      }
      const inputs = {
        ...allExams,
        additionalExamScores: Object.fromEntries(
          (p.additionalExams ?? []).map((exam) => [
            additionalExamKey(p, exam),
            100,
          ]),
        ),
      };
      const maximum = 100 * (row.ege2026.length + row.dvi.length);
      for (const card of [p, programListItem(p)]) {
        expect(matchProgram(card, inputs, "paid", 2026), p.slug).toMatchObject({
          consideredScore: maximum,
          margin:
            row.paidScore2025 !== undefined
              ? maximum - row.paidScore2025
              : null,
        });
        expect(matchProgram(card, inputs, "budget", 2026).margin).toBe(
          row.generalScore2025 !== undefined
            ? maximum - row.generalScore2025
            : null,
        );
        expect(matchProgram(card, inputs, "paid", 2027).margin).toBeNull();
      }
      expect(() => applyReviewedExams({ ...p, campus: "Другой" })).toThrow();
    }
    const bio = get("sechenov-30-05-01-4");
    const scores = {
      "Русский язык": 54,
      Химия: 54,
      Биология: 53,
      Математика: 30,
    };
    expect(
      matchProgram(bio, { ...allExams, scores }, "paid").consideredScore,
    ).toBe(138);
    expect(get("sechenov-06-03-01-7").examRequirements).toHaveLength(0);
  });
  it("keeps the Moscow full-time medicine profile and domestic tuition", () => {
    const p = get("sechenov-31-05-01-1");
    expect(p.tuitionValue).toMatchObject({ value: 1100000, year: 2026 });
    expect(p.tuitionValue.note).toContain("Российской Федерации");
    expect(p.quotas.target.value).toBe(230);
    expect(p.paidPassingHistory?.[0]).toMatchObject({ value: 168, year: 2025 });
    expect(p.passingHistory[0].value).toBe(252);
    expect(p.passingScore).toBeNull();
    expect(get("rudn-applied-math").passingHistory).toEqual([]);
  });
  it("keeps the Moscow Poly profiles and the Russian-language MIPT rate scoped", () => {
    const publishing = get("mospolytech-42-03-03-7");
    expect(publishing.paidPassingHistory?.[0]).toMatchObject({
      year: 2026,
      value: 146,
    });
    expect(publishing.tuitionValue.value).toBe(415000);
    expect(publishing.quotas.target.value).toBe(0);
    // The MIPT card now comes from the 2026 evidence package.
    expect(get("mipt-01-03-02-fpmi").tuitionValue.value).toBe(1014000);
  });
  it("keeps the joint REA law plan and archive on the university page", () => {
    const law = get("rea-international-law");
    expect(law.paidPlaces).toBeNull();
    expect(law.paidPlacesValue.note).toContain("152");
    expect(law.paidPassingHistory ?? []).toEqual([]);
    expect(law.tuitionValue.value).toBe(575000);
    expect(law.examRequirements[2].paidSubjectMinimums?.Информатика.value).toBe(
      46,
    );
  });
  it("links paid places and annual rates only to the reviewed academy group and form", () => {
    const fullTime = get("academy-gps-20-05-01-full-time");
    const partTime = get("academy-gps-20-05-01-part-time");
    expect(fullTime.paidPlacesValue).toMatchObject({ value: 50, year: 2026 });
    expect(fullTime.tuitionValue).toMatchObject({ value: 251173, year: 2026 });
    expect(partTime.paidPlacesValue).toMatchObject({ value: 200, year: 2026 });
    expect(partTime.tuitionValue).toMatchObject({ value: 114167, year: 2026 });
    expect(fullTime.budgetPlaces).toBeNull();
    expect(fullTime.passingHistory).toEqual([]);
    expect(fullTime.paidPassingHistory).toEqual([]);
    expect(fullTime.nextIntake).toMatchObject({
      year: 2027,
      funding: "paid",
      applicationsClose: "2027-08-20",
    });
    expect(partTime.nextIntake?.source.section).toContain("Таблица 8");
    expect(
      catalog.programs.filter(
        (p) =>
          p.universitySlug === "academy-gps" && p.nextIntake?.year === 2027,
      ),
    ).toHaveLength(6);
    expect(
      catalog.directoryDetails.find((d) => d.universitySlug === "mdab")
        ?.intakeDates,
    ).toMatchObject({
      open: "2027-06-16",
      close: "2027-08-30",
      reserve: "2027-09-07",
    });
  });
  it("shows a shared academy group with separate budget and contract histories", () => {
    const architecture = get("glazunov-architecture");
    expect(architecture.budgetPlaces).toBe(6);
    expect(architecture.paidPlaces).toBe(6);
    expect(architecture.tuition).toBe(376530);
    expect(architecture.quotas.separate.value).toBe(1);
    expect(
      architecture.passingHistory.map(({ year, value }) => [year, value]),
    ).toEqual([
      [2025, 425],
      [2026, 375],
    ]);
    expect(
      architecture.paidPassingHistory?.map(({ year, value }) => [year, value]),
    ).toEqual([
      [2025, 240],
      [2026, 254],
    ]);
    expect(architecture.additionalExams).toHaveLength(3);
  });
  it("uses Andriaka's general and contract orders independently of quota results", () => {
    const fineArts = get("andriaka-fine-arts");
    expect(fineArts.passingHistory[0]).toMatchObject({
      year: 2026,
      value: 398,
    });
    expect(fineArts.paidPassingHistory?.[0]).toMatchObject({
      year: 2026,
      value: 374,
    });
    expect(fineArts.budgetPlaces).toBe(32);
    expect(fineArts.paidPlaces).toBe(4);
    expect(fineArts.tuition).toBe(471000);
    expect(fineArts.additionalExams?.map((exam) => exam.minimum.value)).toEqual(
      [58, 58, 58],
    );
  });
  it("links the AUP contract group while keeping semester prices as published", () => {
    const software = get("moscow-110186-09-03-02-full-time");
    expect(software.paidPlaces).toBe(30);
    expect(software.paidPassingHistory?.[0]).toMatchObject({
      year: 2026,
      value: 115,
    });
    expect(software.tuition).toBeNull();
    expect(software.examRequirements[2]?.subjects).toEqual([
      "Информатика",
      "Физика",
    ]);
    expect(
      catalog.universities.find(
        (university) => university.slug === "moscow-110186",
      ),
    ).toBeDefined();
  });
  it("preserves the main-stage order without folding in the additional stage", () => {
    const p = get("muctr-09-03-04-5");
    expect(p.passingHistory[0]).toMatchObject({ value: 237, year: 2026 });
    expect(p.passingHistory[0].note).toContain("Основной этап");
    expect(p.passingHistory[0].sourceSection).toContain("1445");
    expect(p.paidPassingHistory?.[0].note).toContain("граждане РФ");
  });
  it("preserves VAVT funding, quotas and annual prices without assigning an admission stage", () => {
    const marketing = get("vavt-digital-marketing");
    expect(marketing.passingHistory[0]).toMatchObject({
      value: 264,
      year: 2026,
      note: expect.stringContaining("Этап не указан"),
    });
    expect(marketing.paidPassingHistory?.[0]?.value).toBe(194);
    expect(marketing.budgetPlaces).toBe(10);
    expect(marketing.paidPlaces).toBe(30);
    expect(marketing.quotas.general.value).toBe(8);
    expect(marketing.quotas.special.value).toBe(1);
    expect(marketing.quotas.target.value).toBeNull();
    expect(marketing.tuition).toBe(610000);

    const management = get("vavt-management-it");
    const elective = management.examRequirements[1];
    expect(elective?.subjectMinimums?.["Иностранный язык"]?.value).toBe(55);
    expect(elective?.subjectMinimums?.["Информатика"]?.value).toBe(50);
  });
  it("checks the funding-specific minimum and refuses an unverified historical scale", () => {
    const p = get("ranepa-digital-systems");
    const profile = {
      id: "test",
      name: "test",
      updatedAt: "2026-01-01",
      individualAchievements: 0,
      scores: { Математика: 50, "Русский язык": 50, Информатика: 50 },
    };
    expect(matchProgram(p, profile).eligibility).toBe("ineligible");
    const paid = matchProgram(p, profile, "paid");
    expect(paid).toMatchObject({
      eligibility: "eligible",
      passingScore: 177,
      margin: null,
      referenceYear: 2025,
    });
    expect(matchProgram(programListItem(p), profile, "paid")).toEqual(paid);
    const withScale = {
      ...p,
      paidPassingHistory: [
        { ...p.paidPassingHistory![0], year: 2025, value: 177, examScale: 300 },
      ],
    };
    expect(matchProgram(withScale, profile, "paid").margin).toBe(-27);
    expect(
      matchProgram({ ...p, paidPassingHistory: undefined }, profile, "paid")
        .passingScore,
    ).toBeNull();
  });
});
