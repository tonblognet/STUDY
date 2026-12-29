import { describe, expect, it } from "vitest";
import { programs } from "@/lib/data";
import { hseMasterTuition } from "./hse-admissions";
import { matchProgram } from "./admissions/matching";
import { isReviewed } from "./admissions/completeness";
import review from "@/data-sources/universities/hse/review-2026-12-09.json";
import followup from "@/data-sources/universities/hse/review-2026-12-29.json";
import snapshot from "@/data-sources/release/2026-12/evidence/2026-11-16-hse-full-admissions.json";

const hse = programs.filter((row) => row.universitySlug === "hse");

describe("HSE published 2026 admission groups", () => {
  it("preserves each campus and the combined Nizhny Novgorod mathematics contest", () => {
    expect(hse).toHaveLength(121);
    expect(
      Object.fromEntries(
        ["Москва", "Санкт-Петербург", "Нижний Новгород", "Пермь"].map(
          (campus) => [
            campus,
            hse.filter((row) => row.campus === campus).length,
          ],
        ),
      ),
    ).toEqual({
      Москва: 73,
      "Санкт-Петербург": 22,
      "Нижний Новгород": 16,
      Пермь: 10,
    });
    const math = hse.filter(
      (row) =>
        row.campus === "Нижний Новгород" &&
        row.title === "Фундаментальная и прикладная математика",
    );
    expect(math).toHaveLength(1);
    expect(math[0].code).toBe("01.03.01 / 01.03.04");
    expect(math[0].budgetPlaces).toBe(45);
  });

  it("takes the architecture price from the passport confirming its exact code", () => {
    const architecture = hse.find(
      (row) => row.campus === "Санкт-Петербург" && row.title === "Архитектура",
    )!;
    expect(architecture.code).toBe("07.03.01");
    expect(architecture.tuition).toBe(740_000);
    expect(architecture.tuitionValue.sourceUrl).toBe(
      "https://spb.hse.ru/ba/architecture/admission/",
    );
    expect(architecture.tuitionValue.note).toContain("расходится");
  });

  it("keeps missing prices and common-contest quotas unknown", () => {
    expect(hse.filter((row) => row.tuition === null)).toHaveLength(3);
    const economics = hse.find((row) => row.slug === "hse-economics")!;
    expect(economics.budgetPlaces).toBe(100);
    expect(economics.quotas.general.value).toBeNull();
    expect(economics.quotas.general.status).toBe("pending_review");
    expect(hseMasterTuition).toHaveLength(204);
    expect(hseMasterTuition.every((row) => row.tuition.year === 2026)).toBe(
      true,
    );
  });

  it("requires both actor examinations while keeping historical passing results separate", () => {
    const actor = hse.find((row) => row.code === "52.05.01")!;
    expect(actor.level).toBe("Специалитет");
    expect(actor.additionalExams).toHaveLength(2);
    expect(actor.additionalExams!.map((exam) => exam.minimum.value)).toEqual([
      60, 60,
    ]);
    const result = matchProgram(actor, {
      id: "actor-boundary",
      name: "Synthetic exam profile",
      scores: { "Русский язык": 100, Литература: 100 },
      individualAchievements: 0,
      updatedAt: "2026-11-16T00:00:00.000Z",
    });
    expect(result.eligibility).toBe("unknown");
    expect(result.requirementsMissing.join(" ")).toContain("ДВИ");
  });

  it("keeps reviewed masters facts tied to the exact direction and field source", () => {
    const select = (code: string, title: string, campus = "Москва") =>
      hseMasterTuition.find(
        (row) =>
          row.code === code && row.title === title && row.campus === campus,
      )!;
    const cpm = select(
      "01.04.01",
      "Совместная магистратура НИУ ВШЭ и Центра педагогического мастерства",
    );
    expect(cpm.budgetPlaces.value).toBe(18);
    expect(cpm.paidPlaces.value).toBe(5);
    expect(cpm.exams.value).toBe("Математика (письменно)");
    expect(cpm.exams.sourceUrl).toBe("https://www.hse.ru/ma/cpm/admission/");
    expect(cpm.exams.sourceSection).toContain("01.04.01");
    expect(cpm.faculty).toBe("Факультет математики");
    expect(cpm.duration).toBe("2 года");

    const sport = hseMasterTuition.filter((row) =>
      row.programUrl?.endsWith("/ma/insport/"),
    );
    expect(sport).toHaveLength(2);
    expect(
      Object.fromEntries(sport.map((row) => [row.code, row.paidPlaces.value])),
    ).toEqual({
      "38.04.02": 40,
      "40.04.01": 20,
    });
    for (const row of sport) {
      expect(row.paidPlaces.sourceSection).toContain(row.code);
      expect(row.paidPlaces.sourceUrl).toBe(
        "https://www.hse.ru/ma/insport/admission/",
      );
    }
  });
  it("keeps both reviews separate and checks source coverage for every new card", () => {
    const verified = new Set(review.verified);
    expect(verified.size).toBe(42);
    expect(Object.keys(review.pending)).toHaveLength(31);
    const additional = new Set(Object.keys(followup.verified));
    expect(additional.size).toBe(67);
    expect(Object.keys(followup.pending)).toHaveLength(12);
    for (const source of [
      ...review.sources,
      ...Object.values(followup.sources),
    ]) {
      expect(new URL(source.url).hostname).toMatch(/(^|\.)hse\.ru$/);
      expect(source.sha256).toMatch(/^[a-f0-9]{64}$/);
    }
    for (const row of hse) {
      expect(isReviewed(row), row.slug).toBe(
        verified.has(row.slug) || additional.has(row.slug),
      );
      expect(Object.hasOwn(followup.pending, row.slug)).toBe(!isReviewed(row));
      if (additional.has(row.slug)) {
        expect(verified.has(row.slug)).toBe(false);
        expect(row.trust.checkedAt).toBe(followup.checkedAt);
        const seed = snapshot.programs.find((p) => p.slug === row.slug)!;
        for (const key of [
          seed.examsSource,
          seed.placesSource,
          seed.tuitionSource,
          ...seed.history.filter((h) => h.year >= 2025).map((h) => h.source),
        ]) {
          expect(followup.sources).toHaveProperty(key);
        }
      }
      if (!verified.has(row.slug)) continue;
      expect(row.campus, row.slug).toBe("Москва");
      expect(row.trust.checkedAt, row.slug).toBe(review.checkedAt);
      expect(review.pending, row.slug).not.toHaveProperty(row.slug);
    }
    // Every reviewed or pending slug is a real Moscow card.
    for (const slug of [...verified, ...Object.keys(review.pending)])
      expect(
        hse.some((row) => row.slug === slug && row.campus === "Москва"),
        slug,
      ).toBe(true);
  });

  it("uses the common 2026 minimum for each paid alternative but does not infer a 2025 scale", () => {
    expect(followup.rules.source).toBe(snapshot.rulesSource);
    expect(followup.year).toBe(snapshot.year);
    const math = hse.find((row) => row.slug === "hse-math")!;
    const calculate = (informatics: number) =>
      matchProgram(
        math,
        {
          id: "paid-math",
          name: "Тест",
          scores: {
            Математика: 75,
            "Русский язык": 65,
            Информатика: informatics,
          },
          individualAchievements: 0,
          updatedAt: "2026-12-29T04:00:00Z",
        },
        "paid",
      );
    expect(calculate(69).eligibility).toBe("ineligible");
    expect(calculate(70).consideredScore).toBe(210);
    expect(calculate(70).margin).toBeNull();
    expect(
      math.paidPassingHistory?.find((p) => p.year === 2026)?.examScale,
    ).toBe(300);
    const actor = hse.find((row) => row.code === "52.05.01")!;
    expect(
      actor.paidPassingHistory?.find((p) => p.year === 2026)?.examScale,
    ).toBe(400);
    for (const row of hse) {
      for (const point of [
        ...row.passingHistory,
        ...(row.paidPassingHistory ?? []),
      ]) {
        if (point.year !== 2026 || point.value === null || !isReviewed(row))
          expect(point.examScale).toBeUndefined();
      }
      if (!row.paidPlaces)
        expect(row.examRequirements.every((e) => !e.paidSubjectMinimums)).toBe(
          true,
        );
    }
  });
});
