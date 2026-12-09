import { describe, expect, it } from "vitest";
import { programs, universities } from "@/lib/data";
import { isReviewed } from "./completeness";
import { EXAM_SUBJECTS } from "./constants";
import {
  packagePrograms,
  programPackages,
  type ProgramsPackage,
} from "./package-programs";

const subjects = new Set<string>(EXAM_SUBJECTS);

describe("program cards from common evidence packages", () => {
  it("keeps a hashed official source behind every package", () => {
    expect(programPackages.length).toBeGreaterThan(0);
    for (const pkg of programPackages) {
      expect(pkg.schemaVersion, pkg.universitySlug).toBe(2);
      expect(
        universities.some((row) => row.slug === pkg.universitySlug),
        pkg.universitySlug,
      ).toBe(true);
      expect(Number.isNaN(Date.parse(pkg.checkedAt))).toBe(false);
      for (const [id, source] of Object.entries(pkg.sources)) {
        const label = `${pkg.universitySlug}/${id}`;
        expect(new URL(source.url).protocol, label).toBe("https:");
        expect(source.sha256, label).toMatch(/^[a-f0-9]{64}$/);
        expect(Number.isNaN(Date.parse(source.retrievedAt)), label).toBe(false);
        expect(source.title.trim().length, label).toBeGreaterThan(5);
      }
    }
  });

  it("names a source and a place in it for every value, and a reason for every gap", () => {
    const slugs = new Set<string>();
    for (const pkg of programPackages)
      for (const row of pkg.programs) {
        expect(slugs.has(row.slug), row.slug).toBe(false);
        slugs.add(row.slug);
        expect(row.code, row.slug).toMatch(/^\d\d\.\d\d\.\d\d$/);
        const values = [
          row.budgetPlaces,
          row.paidPlaces,
          row.tuition,
          ...Object.values(row.quotas ?? {}),
          ...(row.achievementsMax ? [row.achievementsMax] : []),
        ];
        for (const field of values) {
          expect(pkg.sources[field.source], row.slug).toBeDefined();
          expect(field.locator.trim().length, row.slug).toBeGreaterThan(3);
          if (field.value === null)
            expect(field.note?.trim().length ?? 0, row.slug).toBeGreaterThan(
              10,
            );
          // A published zero (a quota of no places) is a value, not a gap.
          else expect(field.value, row.slug).toBeGreaterThanOrEqual(0);
        }
        for (const exam of row.exams) {
          expect(pkg.sources[exam.source], row.slug).toBeDefined();
          expect(
            pkg.sources[exam.minimaSource ?? exam.source],
            row.slug,
          ).toBeDefined();
          expect(exam.minima.length, row.slug).toBe(exam.subjects.length);
          for (const subject of exam.subjects)
            expect(subjects.has(subject), `${row.slug}: ${subject}`).toBe(true);
          for (const minimum of exam.minima)
            if (minimum !== null) {
              expect(minimum, row.slug).toBeGreaterThanOrEqual(0);
              expect(minimum, row.slug).toBeLessThanOrEqual(100);
            }
        }
        const years = new Set<string>();
        for (const point of row.passing) {
          expect(pkg.sources[point.source], row.slug).toBeDefined();
          expect(["budget", "paid"], row.slug).toContain(point.funding);
          expect(point.year, row.slug).toBeLessThanOrEqual(pkg.year);
          const key = `${point.funding}:${point.year}`;
          expect(years.has(key), `${row.slug} ${key}`).toBe(false);
          years.add(key);
        }
        expect(["verified", "pending_review"], row.slug).toContain(
          row.review.status,
        );
        expect(row.review.note.trim().length, row.slug).toBeGreaterThan(20);
      }
  });

  it("publishes each package program as a card with the same values", () => {
    for (const pkg of programPackages)
      for (const row of pkg.programs) {
        const card = programs.find((program) => program.slug === row.slug);
        expect(card, row.slug).toBeDefined();
        expect(card!.universitySlug, row.slug).toBe(pkg.universitySlug);
        expect(card!.code, row.slug).toBe(row.code);
        expect(card!.trust.dataYear, row.slug).toBe(pkg.year);
        expect(isReviewed(card!), row.slug).toBe(
          row.review.status === "verified",
        );
        expect(card!.tuition, row.slug).toBe(row.tuition.value);
        expect(card!.budgetPlaces, row.slug).toBe(row.budgetPlaces.value);
        expect(card!.paidPlaces, row.slug).toBe(row.paidPlaces.value);
        for (const point of row.passing.filter(
          (item) => item.funding === "budget" && item.value !== null,
        )) {
          const shown = card!.passingHistory.find(
            (item) => item.year === point.year,
          );
          expect(shown?.value, `${row.slug} ${point.year}`).toBe(point.value);
          expect(shown?.sourceUrl, row.slug).toBe(
            pkg.sources[point.source].url,
          );
        }
      }
  });

  const sample: ProgramsPackage = {
    schemaVersion: 2,
    universitySlug: "sample",
    year: 2026,
    checkedAt: "2026-12-09T12:00:00Z",
    sourceName: "Вуз",
    admissionsUrl: "https://example.ru/abit",
    documentTitle: "Документы приёма",
    scope: "Проверка загрузчика",
    sources: {
      doc: {
        url: "https://example.ru/doc.pdf",
        kind: "pdf",
        title: "Документ приёма",
        retrievedAt: "2026-12-09T11:00:00Z",
        sha256: "a".repeat(64),
      },
    },
    programs: [
      {
        slug: "sample-01-03-02",
        code: "01.03.02",
        title: "Прикладная математика и информатика",
        level: "Бакалавриат",
        form: "Очная",
        campus: "Город",
        duration: null,
        faculty: null,
        language: "Русский",
        exams: [
          {
            subjects: ["Математика"],
            minima: [60],
            source: "doc",
            locator: "стр. 1",
          },
          {
            subjects: ["Физика", "Информатика"],
            minima: [55, 60],
            source: "doc",
            locator: "стр. 1",
          },
        ],
        budgetPlaces: { value: 25, source: "doc", locator: "стр. 2" },
        paidPlaces: {
          value: null,
          source: "doc",
          locator: "стр. 2",
          note: "Платные места в документе не указаны.",
        },
        tuition: { value: 300000, source: "doc", locator: "стр. 3" },
        passing: [
          {
            year: 2025,
            funding: "budget",
            value: 270,
            source: "doc",
            locator: "стр. 4",
            examScale: 300,
            status: "conflicting_sources",
          },
          {
            year: 2024,
            funding: "budget",
            value: 265,
            source: "doc",
            locator: "стр. 4",
          },
          {
            year: 2025,
            funding: "paid",
            value: 180,
            source: "doc",
            locator: "стр. 4",
          },
        ],
        review: { status: "pending_review", note: "Источники расходятся." },
        tags: [],
      },
    ],
    issues: [],
  };

  it("never turns a gap into a number or a disputed score into a reference", () => {
    const [card] = packagePrograms(sample);
    expect(card.paidPlaces).toBeNull();
    expect(card.paidPlacesValue.status).toBe("not_published");
    expect(card.paidPlacesValue.note).toContain("не указаны");
    expect(card.budgetPlacesValue).toMatchObject({
      value: 25,
      status: "verified",
      year: 2026,
      sourceUrl: "https://example.ru/doc.pdf",
    });
    // The disputed 2025 score stays in the history with its status only.
    expect(card.passingScore).toBeNull();
    expect(card.passingScoreValue.status).toBe("conflicting_sources");
    expect(card.passingHistory.map((point) => point.year)).toEqual([
      2024, 2025,
    ]);
    expect(card.paidPassingHistory?.map((point) => point.value)).toEqual([180]);
    expect(card.examRequirements[1].label).toBe("Один предмет по выбору");
    expect(card.examRequirements[1].minimum.value).toBe(55);
    expect(
      card.examRequirements[1].subjectMinimums?.["Информатика"].value,
    ).toBe(60);
    expect(card.quotas.general.value).toBeNull();
    expect(card.trust.status).toBe("pending_review");
    expect(card.duration).toBe("Срок уточняется");
  });

  it("rejects a package of another layout or with an unknown source", () => {
    expect(() => packagePrograms({ ...sample, schemaVersion: 1 })).toThrow();
    expect(() =>
      packagePrograms({
        ...sample,
        programs: [
          {
            ...sample.programs[0],
            tuition: { value: 1, source: "missing", locator: "стр. 1" },
          },
        ],
      }),
    ).toThrow(/Нет источника/);
  });
});
