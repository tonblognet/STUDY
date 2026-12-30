import { describe, expect, it } from "vitest";
import { EXAM_SUBJECTS } from "./constants";
import {
  calendarPeriod,
  ege2027,
  egeCalendarSchema,
  examDays,
  examDate,
} from "./ege-2027";
import { intakeResult, nextIntakeSchema } from "./next-intake";
import {
  gpsMasters,
  gpsPaidIntake,
} from "@/data-sources/universities/academy-gps/intake-2027";

describe("Кампания 2027", () => {
  it("показывает магистратуру ГПС только для проверенной редакции правил", () => {
    const nextIntake = gpsPaidIntake("40.05.03", "Очная")!;
    const current = { universitySlug: "academy-gps", nextIntake };
    expect(gpsMasters([])).toEqual([]);
    expect(
      gpsMasters([
        {
          ...current,
          nextIntake: {
            ...nextIntake,
            source: { ...nextIntake.source, sha256: "a".repeat(64) },
          },
        },
      ]),
    ).toEqual([]);
    const rows = gpsMasters([current]);
    expect(rows.map((row) => row.code).sort()).toEqual([
      "20.04.01",
      "38.04.04",
    ]);
    for (const row of rows) {
      expect(row).toMatchObject({
        form: "Заочная",
        durationYears: 2.5,
        funding: "paid",
        applicationsOpen: "2027-06-20",
        applicationsClose: "2027-09-10",
        exam: "Устный экзамен по специальности",
        maximum: 100,
      });
      expect(row).not.toHaveProperty("places");
      expect(row).not.toHaveProperty("minimum");
    }
  });
  it("различает два приказа и каждую из 11 дисциплин", () => {
    expect(
      EXAM_SUBJECTS.map((subject) => Object.values(ege2027.minimums[subject])),
    ).toEqual([
      [40, 42],
      [40, 40],
      [46, 45],
      [41, 40],
      [40, 40],
      [40, 39],
      [40, 39],
      [45, 42],
      [40, 38],
      [40, 40],
      [40, 35],
    ]);
    const invalid = structuredClone(ege2027);
    invalid.minimums.Физика.science = 101;
    expect(egeCalendarSchema.safeParse(invalid).success).toBe(false);
    expect(
      egeCalendarSchema.safeParse({ ...ege2027, minimums: {} }).success,
    ).toBe(false);
  });
  it("различает даты периодов, обе части языка и дни информатики", () => {
    expect(examDays("main").map(([iso]) => examDate(iso))).toEqual([
      "1 июня",
      "4 июня",
      "7 июня",
      "10 июня",
      "15 июня",
      "18 июня",
      "19 июня",
    ]);
    expect(examDays("earlyReserve").map(([iso]) => examDate(iso))).toEqual([
      "12 апреля",
      "15 апреля",
      "16 апреля",
      "19 апреля",
    ]);
    expect(
      examDays("autumn").map(([iso, list]) => [
        examDate(iso),
        list[0].subject,
        list[0].part,
      ]),
    ).toEqual([
      ["3 сентября", "Русский язык", undefined],
      ["7 сентября", "Математика", "базовая"],
    ]);
    expect(
      examDays("autumnReserve").map(([iso, list]) => [
        examDate(iso),
        list.length,
      ]),
    ).toEqual([["24 сентября", 2]]);
    expect(examDays("early")[0][0]).toBe("2027-03-19");
    expect(
      examDays("main").filter(([, exams]) =>
        exams.some((e) => e.subject === "Информатика"),
      ),
    ).toHaveLength(2);
    expect(examDays("reserve").map(([iso]) => iso)).toEqual([
      "2027-06-21",
      "2027-06-23",
      "2027-06-25",
      "2027-06-26",
    ]);
    expect(
      examDays("retake").map(([iso, exams]) => [
        iso,
        exams.find((e) => e.subject === "Иностранный язык")?.chineseMinutes,
      ]),
    ).toEqual([
      ["2027-07-08", 180],
      ["2027-07-09", 14],
    ]);
    for (const input of ["constructor", "invalid", ["main", "early"], "", null])
      expect(calendarPeriod(input)).toBe("main");
    expect(calendarPeriod("early")).toBe("early");
    const wrongYear = structuredClone(ege2027);
    wrongYear.exams[0].main = ["2026-06-01"];
    expect(egeCalendarSchema.safeParse(wrongYear).success).toBe(false);
  });
  it("сверяет формы и не переносит места и стоимость в следующий набор", () => {
    const rules = gpsPaidIntake("40.05.03", "Очная")!;
    expect(rules.applicationsOpen).toBe("2027-06-20");
    expect(rules.applicationsClose).toBe("2027-08-20");
    expect(rules).not.toHaveProperty("tuition");
    expect(gpsPaidIntake("40.05.03", "Заочная")).toBeUndefined();
    expect(gpsPaidIntake("20.03.01", "Заочная")!.source.section).toMatch(
      /Таблица 8/,
    );
    expect(
      nextIntakeSchema.safeParse({ ...rules, applicationsClose: "2026-08-20" })
        .success,
    ).toBe(false);
    expect(
      nextIntakeSchema.safeParse({
        ...rules,
        requirements: [...rules.requirements, rules.requirements[0]],
      }).success,
    ).toBe(false);
  });
  it("для экспертизы достаточно одного из двух предметов, пустое поле не равно нулю", () => {
    const { requirements } = gpsPaidIntake("40.05.03", "Очная")!;
    const base = { "Русский язык": 36, Обществознание: 42 };
    const pass = { missing: [], below: [] };
    expect(intakeResult(requirements, { ...base, Информатика: 40 })).toEqual(
      pass,
    );
    expect(
      intakeResult(requirements, { ...base, История: 32, Информатика: 0 }),
    ).toEqual(pass);
    expect(intakeResult(requirements, { ...base, История: 0 })).toEqual({
      missing: ["История или Информатика"],
      below: [],
    });
    expect(
      intakeResult(requirements, { ...base, История: 31, Информатика: 39 })
        .below,
    ).toHaveLength(1);
    expect(
      intakeResult(requirements, { ...base, Информатика: 101 }).missing,
    ).toHaveLength(1);
  });
});
