import { describe, expect, it } from "vitest";
import { collegePlansForYear } from "./admissions";
import {
  collegeVocationalTrainingSchema,
  getCollegeVocationalTraining,
  vocationalPlansForYear,
} from "./vocational-training";

const vmt = getCollegeVocationalTraining("college-106742", 2027)!;

describe("adapted vocational training", () => {
  it("preserves both sites and keeps the separate training plan out of SPO counts", () => {
    expect(getCollegeVocationalTraining(vmt.slug)).toBe(vmt);
    expect(
      vocationalPlansForYear(2027).map(({ college }) => college.slug),
    ).toEqual([vmt.slug]);
    expect(vocationalPlansForYear(2028)).toEqual([]);
    expect(getCollegeVocationalTraining(vmt.slug, 2026)).toBeUndefined();
    expect(getCollegeVocationalTraining("college-14014093")).toBeUndefined();
    expect(
      collegePlansForYear(2027).some(
        ({ college }) => college.slug === vmt.slug,
      ),
    ).toBe(false);
    expect(vmt.groups).toHaveLength(5);
    expect(
      vmt.groups
        .filter(({ branchSlug }) => branchSlug === null)
        .reduce((sum, g) => sum + g.budgetPlaces, 0),
    ).toBe(48);
    expect(vmt.groups.filter(({ code }) => code === "13249")).toMatchObject([
      { campus: "Нижний Тагил", budgetPlaces: 12, branchSlug: null },
      {
        campus: "с. Петрокаменское",
        budgetPlaces: 8,
        branchSlug: "college-14014093",
      },
    ]);
    expect(
      vmt.groups.every(({ durationMonths }) => durationMonths === 22),
    ).toBe(true);
  });

  it("keeps historical entry requirements out of the following campaign", () => {
    const novouralsk = getCollegeVocationalTraining("college-110738", 2026)!;
    expect(novouralsk.groups).toHaveLength(2);
    expect(novouralsk.groups[0]).toMatchObject({
      form: "Очная",
      requirement: "После 9 класса",
    });
    expect(
      getCollegeVocationalTraining("college-110738", 2027),
    ).toBeUndefined();
    expect(vmt.groups[0].form).toBeUndefined();
    expect(vmt.groups[0].requirement).toBeUndefined();
    expect(
      getCollegeVocationalTraining("college-111069", 2026)?.groups[0]
        .requirement,
    ).toContain("адаптированные");
  });

  it("requires a verified source, a matching branch and a single record per campus", () => {
    const [group] = vmt.groups;
    const valid = (plans: unknown[]) =>
      collegeVocationalTrainingSchema.safeParse({ schemaVersion: 1, plans })
        .success;
    expect(valid([vmt, vmt])).toBe(false);
    expect(valid([{ ...vmt, groups: [group, group] }])).toBe(false);
    for (const override of [
      { branchSlug: "college-0" },
      { code: "34.02.01" },
      { afterGrade: 9 },
      { budgetPlaces: null },
    ]) {
      expect(valid([{ ...vmt, groups: [{ ...group, ...override }] }])).toBe(
        false,
      );
    }
    for (const url of [
      "https://vmtnt.ru.example.org/",
      "https://guest@vmtnt.ru/",
      "http://vmtnt.ru/",
    ]) {
      expect(valid([{ ...vmt, source: { ...vmt.source, url } }])).toBe(false);
    }
    expect(
      valid([{ ...vmt, source: { ...vmt.source, status: "draft" } }]),
    ).toBe(false);
  });
});
