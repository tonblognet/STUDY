import { describe, expect, it } from "vitest";
import mma from "@/data-sources/release/2026-12/evidence/2026-12-29-mma-admissions.json";
import nid from "@/data-sources/release/2026-12/evidence/2026-12-29-nid-admissions.json";
import rgsu from "@/data-sources/release/2026-12/evidence/2026-12-29-rgsu-admissions.json";
import { packagePrograms } from "./package-programs";

describe("РГСУ в Москве, приём 2026 года", () => {
  const cards = packagePrograms(rgsu);
  it("отделяет заочную юриспруденцию после профильного СПО от приёма после школы", () => {
    expect(cards).toHaveLength(94);
    expect(
      cards.filter((x) => x.code === "40.03.01" && x.form === "Заочная"),
    ).toHaveLength(0);
    expect(
      rgsu.additionalRows
        .filter(
          (x) =>
            x.code === "40.03.01" &&
            x.kind === "places" &&
            x.form === "Заочная",
        )
        .map((x) => x.value),
    ).toEqual([15, 15]);
    expect(cards.filter((x) => x.additionalExams)).toHaveLength(18);
    expect(cards.filter((x) => x.tuition !== null)).toHaveLength(90);
    expect(cards.reduce((n, x) => n + (x.budgetPlaces ?? 0), 0)).toBe(736);
    expect(cards.reduce((n, x) => n + (x.paidPlaces ?? 0), 0)).toBe(4783);
  });
  it("различает заочную форму с ДОТ и без ДОТ по цене, плану, проходному и предметам", () => {
    const rows = cards.filter(
      (x) => x.code === "09.03.02" && x.form === "Заочная",
    );
    expect(
      rows.map((x) => [
        x.title.includes("дистанционных"),
        x.tuition,
        x.paidPlaces,
        x.paidPassingHistory?.find((p) => p.year === 2026)?.value,
      ]),
    ).toEqual([
      [false, 108000, 100, 127],
      [true, 103000, 120, 140],
    ]);
    for (const row of rows) {
      const choice = row.examRequirements[1];
      expect(choice.paidSubjectMinimums?.["Информатика"].value).toBe(46);
      expect(choice.subjectMinimums?.["Физика"].value).toBe(41);
    }
    const foreign = rgsu.programs.flatMap((x) =>
      x.exams.filter((e) => e.subjects.includes("Иностранный язык")),
    );
    expect(foreign).toHaveLength(35);
    for (const exam of foreign)
      expect(exam).toMatchObject({
        foreignLanguages: ["Английский", "Немецкий", "Французский"],
      });
  });
  it("сверяет проходные по виду финансирования и исключает спорные итоги", () => {
    const points = cards
      .flatMap((x) => x.passingHistory ?? [])
      .filter((x) => x.year === 2026);
    expect(points).toHaveLength(43);
    expect(
      cards
        .flatMap((x) => x.paidPassingHistory ?? [])
        .filter((x) => x.year === 2026),
    ).toHaveLength(84);
    expect(points.every((x) => x.examScale === 300)).toBe(true);
    const medicine = cards.find((x) => x.code === "31.05.01")!;
    expect(medicine.passingHistory?.find((x) => x.year === 2026)?.value).toBe(
      301,
    );
    expect(
      medicine.paidPassingHistory?.find((x) => x.year === 2026)?.value,
    ).toBe(128);
    expect(medicine.individualAchievementsMax?.value).toBe(10);
    for (const row of rgsu.pendingReview)
      expect(
        cards
          .find((x) => x.form === row.form && x.code === row.code)
          ?.passingHistory?.some((x) => x.year === row.year),
      ).toBe(false);
  });
  it("отделяет места колледжа на разных базах поступления", () => {
    const rows = rgsu.additionalRows.filter(
      (x) => x.code === "09.02.12" && x.kind === "places",
    );
    expect(
      rows.map((x) => [x.label.includes("после 9"), x.funding, x.value]),
    ).toEqual([
      [true, "budget", 10],
      [true, "paid", 40],
      [false, "budget", 5],
      [false, "paid", 20],
    ]);
  });
});

describe("ММА и НИД, приём 2026 года", () => {
  it("проверяет профиль, не переносит тариф за семестр на год и бюджет магистратуры на бакалавриат", () => {
    const cards = packagePrograms(mma);
    expect(cards).toHaveLength(35);
    expect(cards.every((x) => x.budgetPlaces === 0 && x.tuition === null)).toBe(
      true,
    );
    expect(cards.reduce((n, x) => n + x.paidPlaces!, 0)).toBe(9506);
    const pedagogy = cards.filter((x) => x.code === "44.03.01");
    expect(new Set(pedagogy.map((x) => x.title)).size).toBe(5);
    expect(
      pedagogy.find((x) => x.title.includes("физическая культура"))
        ?.examRequirements[0].subjects,
    ).toEqual(["Биология"]);
    expect(
      mma.additionalRows.filter((x) => x.funding === "budget"),
    ).toMatchObject([{ code: "44.04.01", form: "Заочная", value: 10 }]);
  });
  it("сохраняет платный план НИД без расчёта по спорному набору творческих испытаний", () => {
    expect(nid.programs).toHaveLength(0);
    expect(
      nid.additionalRows
        .filter(
          (x) =>
            x.kind === "places" &&
            x.code === "54.03.01" &&
            x.funding === "paid",
        )
        .map((x) => x.value),
    ).toEqual([100, 75]);
    expect(
      nid.additionalRows
        .filter((x) => x.kind === "tuition" && x.code === "54.02.01")
        .map((x) => x.value),
    ).toEqual([335000, 335000]);
    expect(
      nid.pendingReview.some((x) => x.code === "54.02.01" && x.total === 60),
    ).toBe(true);
  });
});
