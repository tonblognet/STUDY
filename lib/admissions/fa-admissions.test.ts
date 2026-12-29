import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import fa from "@/data-sources/release/2026-12/evidence/2026-12-29-fa-admissions.json";
import { faBranchPackages } from "@/data-sources/universities/fa/branch-packages";
import { expandedPrograms } from "@/lib/catalog-expansion";
import { programs } from "@/lib/data";
import { packagePrograms } from "./package-programs";

describe("Финансовый университет, Москва, 2026", () => {
  const cards = packagePrograms(fa);

  it("сохраняет ссылки на пять однозначных очных групп и не переносит результаты на направления с несколькими конкурсами", () => {
    const ids = {
      "fa-09-03-03-5":
        "Прикладные информационные системы в экономике и финансах",
      "fa-10-03-01-6":
        "Безопасность автоматизированных систем в кредитно-финансовой сфере",
      "fa-40-03-01-7": "Юриспруденция",
      "fa-43-03-02-9": "Туристический бизнес и экономика впечатлений",
      "fa-27-03-05-10": "Управление цифровыми инновациями",
    };
    for (const [id, title] of Object.entries(ids)) {
      const byId = programs.filter((row) => row.id === id || row.slug === id);
      expect(byId).toHaveLength(1);
      expect(byId[0]).toMatchObject({
        id,
        slug: id,
        title,
        form: "Очная",
        campus: "Москва",
        universitySlug: "fa",
        verified: true,
      });
      expect(
        cards.filter(
          (row) => row.code === byId[0].code && row.form === "Очная",
        ),
      ).toHaveLength(1);
    }
    const seeds = expandedPrograms.filter((row) => row.universitySlug === "fa");
    expect(seeds.map((row) => row.id)).toEqual([
      "fa-38-03-01-1",
      "fa-38-03-02-2",
      "fa-38-03-05-3",
      "fa-38-03-04-4",
      "fa-42-03-01-8",
    ]);
    for (const seed of seeds) {
      expect(
        cards.filter((row) => row.code === seed.code && row.form === "Очная")
          .length,
      ).toBeGreaterThan(1);
      expect(programs.find((row) => row.id === seed.id)).toMatchObject({
        passingHistory: [],
        budgetPlaces: null,
        paidPlaces: null,
        tuition: null,
      });
    }
  });

  it("учитывает каждую из 296 сумм с ИД ровно один раз и оставляет 2025 без проходных", () => {
    expect(cards).toHaveLength(68);
    expect(cards.flatMap((row) => row.passingHistory)).toHaveLength(56);
    expect(cards.flatMap((row) => row.paidPassingHistory ?? [])).toHaveLength(
      68,
    );
    const results = cards.flatMap((row) => [
      ...row.passingHistory,
      ...(row.paidPassingHistory ?? []),
    ]);
    for (const point of results)
      expect(point).toMatchObject({
        year: 2026,
        status: "verified",
        examScale: 300,
        sourceUrl: fa.sources.statistics.url,
      });
    expect(
      cards.every(
        (row) =>
          row.passingScoreValue.value === null &&
          row.passingScoreValue.year === 2025,
      ),
    ).toBe(true);
    expect(fa.additionalRows).toHaveLength(172);
    expect(
      fa.additionalRows.every(
        (row) =>
          row.kind === "passing_score" && !row.label.startsWith("Бакалавриат"),
      ),
    ).toBe(true);
    expect(
      new Set([
        ...results.map((row) => row.sourceSection),
        ...fa.additionalRows.map((row) => row.section),
      ]).size,
    ).toBe(296);
    expect(cards.reduce((n, row) => n + (row.budgetPlaces ?? 0), 0)).toBe(1925);
    expect(cards.reduce((n, row) => n + row.paidPlaces!, 0)).toBe(4364);
    expect(
      cards.reduce((n, row) => n + (row.quotas.target.value ?? 0), 0),
    ).toBe(97);
  });

  it("разделяет три формы, испытания по приказу № 0667/о и пороги двух оснований", () => {
    expect(
      cards
        .filter((row) => row.code === "09.03.03")
        .map((row) => [
          row.form,
          row.budgetPlaces,
          row.paidPlaces,
          row.tuition,
          row.passingHistory[0].value,
        ]),
    ).toEqual([
      ["Заочная", 38, 70, 220000, 260],
      ["Очная", 79, 46, 415000, 266],
      ["Очно-заочная", 25, 5, 260000, 253],
    ]);
    const special = cards.find((row) => row.code === "38.05.01")!;
    expect(special.sourceUrl).toBe(fa.sources.fa667.url);
    expect(special.examRequirements[2].subjects).toEqual([
      "Информатика",
      "Обществознание",
      "История",
    ]);
    for (const row of cards.filter((row) => row.code === "38.03.01")) {
      const choice = row.examRequirements[2];
      const full = row.form === "Очная";
      expect(
        (choice.subjectMinimums?.["Иностранный язык"] ?? choice.minimum).value,
      ).toBe(full ? 65 : 50);
      expect(choice.paidSubjectMinimums?.["Иностранный язык"].value).toBe(
        full ? 50 : 30,
      );
      expect(choice.paidSubjectMinimums?.["История"].value).toBe(
        full ? 50 : 36,
      );
    }
  });
});

describe("Филиалы Финансового университета, 2026", () => {
  const cards = faBranchPackages.flatMap(packagePrograms);

  it("сверяет каждое место с точной группой приказа и хешем извлечения", () => {
    expect(faBranchPackages).toHaveLength(16);
    expect(cards).toHaveLength(120);
    expect(cards.reduce((n, row) => n + (row.budgetPlaces ?? 0), 0)).toBe(704);
    expect(cards.reduce((n, row) => n + row.paidPlaces!, 0)).toBe(3458);
    expect(
      cards.reduce((n, row) => n + (row.quotas.target.value ?? 0), 0),
    ).toBe(38);
    for (const pkg of faBranchPackages) {
      const { extract, sha256, sha256Basis } = pkg.sources.order;
      expect(sha256Basis).toBe("extract-only");
      expect(
        createHash("sha256").update(JSON.stringify(extract)).digest("hex"),
      ).toBe(sha256);
      for (const row of pkg.programs) {
        const tags: readonly string[] = row.tags;
        const matches = extract.rows.filter(
          (r) =>
            r.code === row.code &&
            r.title === row.title &&
            r.form === row.form &&
            r.dot === tags.includes("Дистанционные образовательные технологии"),
        );
        expect(matches, row.slug).toHaveLength(1);
        expect(matches[0]).toMatchObject({
          budget: row.budgetPlaces.value,
          paid: row.paidPlaces.value,
        });
      }
    }
  });

  it("различает ноль и пустую ячейку, исключает разночтения Тулы и Липецка", () => {
    expect(cards.filter((row) => row.budgetPlaces === 0)).toHaveLength(26);
    expect(
      cards
        .filter((row) => row.budgetPlaces === null)
        .map((row) => [row.campus, row.code, row.form, row.paidPlaces]),
    ).toEqual([["Владикавказ", "38.03.02", "Очно-заочная", 34]]);
    expect(
      cards.some(
        (row) => row.campus === "Липецк" && row.title === "Анализ данных",
      ),
    ).toBe(false);
    expect(
      cards.some(
        (row) =>
          row.campus === "Тула" &&
          row.form === "Очная" &&
          ["38.03.01", "38.03.02", "38.03.04", "38.03.05"].includes(row.code),
      ),
    ).toBe(false);
  });

  it("использует филиальные пороги и не переносит московскую историю", () => {
    for (const row of cards) {
      expect(row.passingHistory).toEqual([]);
      expect(row.paidPassingHistory).toEqual([]);
      expect(row.examRequirements).toHaveLength(3);
      for (const exam of row.examRequirements) {
        expect(exam.minimum.value).toBe(50);
        if (exam.subjects.includes("Математика"))
          expect(exam.paidSubjectMinimums?.["Математика"].value).toBe(40);
        if (exam.subjects.includes("Литература"))
          expect(exam.paidSubjectMinimums?.["Литература"].value).toBe(40);
        if (exam.subjects.includes("Иностранный язык"))
          expect(exam.paidSubjectMinimums?.["Иностранный язык"].value).toBe(45);
      }
    }
  });
});
