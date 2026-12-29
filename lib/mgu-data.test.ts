import { createHash } from "node:crypto";
import followup from "@/data-sources/universities/msu/review-2026-12-29.json";
import { describe, expect, it } from "vitest";
import { programs } from "./data";
import { matchProgram } from "./admissions/matching";
import {
  getMguProgramPassingHistory,
  getMguProgramTitle,
  mguCatalogPrograms,
  mguPassingScoreRecords,
  getMguEgeGroups,
} from "./mgu-data";

describe("МГУ: идентичность конкурсных групп и архив", () => {
  it("изолирует конфликт источников и несопоставимый тренд", () => {
    const math = programs.find(
      (p) => p.universitySlug === "mgu" && p.title === "Математика",
    )!;
    expect(math.passingScoreValue.status).toBe("conflicting_sources");
    expect(math.passingScoreValue.note).toContain("324");
    const match = matchProgram(math, {
      id: "test",
      name: "test",
      scores: {},
      individualAchievements: 0,
      updatedAt: "2026-09-08",
    });
    expect(match.category).toBe("insufficient");
    expect(match.trend).toBeNull();
  });
  it("сохраняет все 85 групп и общую группу наук о Земле", () => {
    const msu = programs.filter((p) => p.universitySlug === "mgu");
    expect(msu).toHaveLength(85);
    expect(new Set(msu.map((p) => p.slug)).size).toBe(85);
    expect(msu.find((p) => p.slug === "mgu-economics")?.id).toBe(
      "msu-economics",
    );
    expect(msu.filter((p) => p.code === "05.03.00")).toHaveLength(1);
    expect(msu.find((p) => p.code === "05.03.00")?.budgetPlaces).toBe(147);
  });
  it("не переносит баллы общей физики на отдельный новый профиль", () => {
    const seed = mguCatalogPrograms.find((p) =>
      p.description.includes('программа "Теоретическая'),
    )!;
    expect(getMguProgramTitle(seed.description)).toBe(
      "Теоретическая и математическая физика",
    );
    // The profile has its own row since 2026; earlier general physics
    // scores are not carried over.
    expect(
      getMguProgramPassingHistory(seed).map((p) => [p.year, p.score]),
    ).toEqual([[2026, 389]]);
  });
  it("не переносит математику на фундаментальную математику до появления профиля", () => {
    const seed = mguCatalogPrograms[2];
    expect(getMguProgramPassingHistory(seed).some((p) => p.year < 2021)).toBe(
      false,
    );
    expect(
      getMguProgramPassingHistory(seed).find((p) => p.year === 2024)?.score,
    ).toBe(379);
  });
  it("различает обязательные экзамены и альтернативы", () => {
    const cmc = mguCatalogPrograms.find((p) =>
      p.faculty.includes("кибернетики"),
    )!;
    expect(getMguEgeGroups(cmc).map((p) => p.subjects)).toEqual([
      ["Математика"],
      ["Физика"],
      ["Информатика"],
      ["Русский язык"],
    ]);
    const physics = mguCatalogPrograms.find((p) => p.code === "03.05.02")!;
    expect(
      getMguEgeGroups(physics).some(
        (p) =>
          p.subjects.includes("Математика") &&
          p.subjects.includes("Информатика"),
      ),
    ).toBe(true);
  });
  it("сохраняет обе волны и годы источников", () => {
    const row = mguPassingScoreRecords.find(
      (p) => p.year === 2015 && p.program === "Математика",
    )!;
    expect(row.firstWaveScore).toBe(346);
    expect(row.secondWaveScore).toBe(328);
    expect(new Set(mguPassingScoreRecords.map((p) => p.year)).size).toBe(16);
    expect(
      mguPassingScoreRecords.every((p) =>
        new URL(p.sourceUrl).hostname.endsWith("msu.ru"),
      ),
    ).toBe(true);
    expect(
      mguPassingScoreRecords.some((p) =>
        p.faculty.toLowerCase().includes("филиал"),
      ),
    ).toBe(false);
  });
  it("marks as reviewed only the cards re-checked against the MSU documents", async () => {
    const { programs } = await import("./data");
    const { isReviewed } = await import("./admissions/completeness");
    const review = (
      await import("@/data-sources/universities/msu/review-2026-12-09.json")
    ).default;
    const verified = new Set(review.verified);
    const mgu = programs.filter((row) => row.universitySlug === "mgu");
    expect(mgu).toHaveLength(85);
    expect(verified.size + Object.keys(review.pending).length).toBe(85);
    for (const row of followup.verified) {
      expect(review.pending).toHaveProperty(row.slug);
      verified.add(row.slug);
    }
    expect(verified.size).toBe(80);
    for (const row of mgu) {
      expect(isReviewed(row), row.slug).toBe(verified.has(row.slug));
      if (verified.has(row.slug))
        expect(row.passingScoreValue.status, row.slug).not.toBe(
          "conflicting_sources",
        );
      else expect(review.pending, row.slug).toHaveProperty(row.slug);
    }
    for (const source of review.sources) {
      expect(new URL(source.url).hostname).toMatch(/(^|\.)msu\.ru$/);
      expect(source.sha256).toMatch(/^[a-f0-9]{64}$/);
    }
    // The 2026 results come from the MSU page and reach the cards.
    const scores2026 = mguPassingScoreRecords.filter((p) => p.year === 2026);
    expect(scores2026).toHaveLength(70);
    expect(
      scores2026.every(
        (p) => p.sourceUrl === "https://msu.ru/entrance/pr-b-2026.php",
      ),
    ).toBe(true);
    expect(
      mgu.filter((row) => row.passingHistory.some((p) => p.year === 2026))
        .length,
    ).toBe(60);
  });
  it("подтверждает годовую стоимость семи групп по повторной сверке факультетов", () => {
    expect(followup.verified).toHaveLength(7);
    for (const row of followup.verified) {
      const program = programs.find((p) => p.slug === row.slug)!;
      const { extract } = row;
      expect(
        createHash("sha256").update(JSON.stringify(extract)).digest("hex"),
      ).toBe(row.sourceSha256);
      expect(program.code).toBe(extract.code);
      expect(program.faculty).toBe(extract.faculty);
      expect(program.tuitionValue).toMatchObject({
        year: 2026,
        status: "verified",
        sourceUrl: row.sourceUrl,
        checkedAt: followup.checkedAt,
        value: Math.round(
          Number(extract.amount.replace(" ", "").replace(",", ".")) *
            extract.multiplier,
        ),
      });
    }
    expect(
      programs.find((p) => p.slug === "mgu-01-03-02-85")?.tuitionValue
        .sourceUrl,
    ).toBe("https://ai.msu.ru/admission/bachelors");
  });
});
