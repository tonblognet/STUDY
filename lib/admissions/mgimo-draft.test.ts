import { createHash } from "node:crypto";
import { describe, expect, it } from "vitest";
import draft from "@/data-sources/release/2026-12/evidence/2026-12-29-mgimo-draft.json";

describe("Проект правил МГИМО на 2027 год", () => {
  it("отделяет проект от утверждённых условий и проверяет хеши выписок", () => {
    expect(draft.documentStatus).toBe("draft");
    expect(draft.status).toBe("pending_review");
    for (const source of Object.values(draft.sources)) {
      expect(source.sourceSha256Basis).toBe("extract-only");
      expect(
        createHash("sha256")
          .update(JSON.stringify(source.extract))
          .digest("hex"),
      ).toBe(source.sourceSha256);
    }
    expect(draft.sources.egeMinimums.locator).toContain("С. 2");
  });

  it("сверяет минимумы по кампусу, направлению и конкурсу, сохраняя пробел Одинцова", () => {
    const { exams, minimums, egeMinimums } = draft.sources;
    const codes: Record<string, string> = draft.directionCodes.byName;
    const gaps: string[] = [];
    let matched = 0;
    expect(exams.extract).toHaveLength(34);
    expect(exams.extract.flatMap((group) => group.profiles)).toHaveLength(41);
    expect(exams.extract.filter((group) => group.additional)).toHaveLength(7);
    for (const group of exams.extract) {
      const { campus, contest, subjects, direction } = group;
      const rule = egeMinimums.extract.find(
        (entry) => entry.campus === campus,
      )!;
      expect(codes[direction]).toBeDefined();
      const byDirection = new Map(Object.entries(rule.byDirection));
      const byContest = new Map(Object.entries(rule.byContest));
      const scores: Record<string, number | undefined> = {
        ...rule.defaults,
        ...byDirection.get(codes[direction]),
        ...byContest.get(contest),
      };
      const expected = subjects.map((choices) =>
        choices.map((subject) => {
          if (scores[subject] == null) gaps.push(`${contest} · ${subject}`);
          else matched++;
          return scores[subject] ?? null;
        }),
      );
      const rows = minimums.extract.filter(
        (entry) => entry.campus === campus && entry.contest === contest,
      );
      expect(rows).toHaveLength(1);
      expect(rows[0].minimums).toEqual(expected);
    }
    expect(matched).toBe(112);
    expect(gaps).toEqual(["ОД-Тур · География"]);
  });
});
