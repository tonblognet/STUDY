import { describe, expect, it } from "vitest";
import { EXAM_SUBJECTS } from "../admissions/constants";
import { getAdditionalExams } from "../admissions/exams";
import { groupMatches, matchProgram } from "../admissions/matching";
import type { ScoreSet } from "../admissions/types";
import { programs } from "../data";
import { programListItem } from "./program-list";

describe("program list projection", () => {
  it("preserves matching results and links to additional-exam minimums", () => {
    const list = programs.map(programListItem);
    const profile: ScoreSet = {
      id: "projection-test",
      name: "Проверка",
      scores: { Математика: 85, Информатика: 85, "Русский язык": 85 },
      individualAchievements: 5,
      additionalExamScores: Object.fromEntries(
        programs.flatMap((program) =>
          getAdditionalExams(program).map((exam) => [
            `${program.slug}:${exam.id}`,
            85,
          ]),
        ),
      ),
      updatedAt: "2026-11-10T00:00:00.000Z",
    };
    expect(
      groupMatches(list, profile).map(({ program, match }) => [
        program.id,
        match,
      ]),
    ).toEqual(
      groupMatches(programs, profile).map(({ program, match }) => [
        program.id,
        match,
      ]),
    );
    const examLinks = (rows: typeof list) =>
      rows.flatMap((row) =>
        getAdditionalExams(row).map(({ id, minimum }) => [
          row.slug,
          id,
          minimum.sourceUrl,
          minimum.year,
        ]),
      );
    expect(examLinks(list)).toEqual(examLinks(programs));
    expect(examLinks(list).length).toBeGreaterThan(0);
    for (const [i, program] of programs.entries()) {
      expect(list[i].campus).toBe(program.campus);
      if (program.nextIntake) {
        const applicant = {
          ...profile,
          individualAchievements: 0,
          scores: Object.fromEntries(
            EXAM_SUBJECTS.map((subject) => [subject, 85]),
          ),
          foreignLanguage: "Английский",
        };
        const { funding, year } = program.nextIntake;
        const full = matchProgram(program, applicant, funding, year);
        expect(full.consideredScore).not.toBeNull();
        expect(matchProgram(list[i], applicant, funding, year)).toEqual(full);
        const incomplete = { ...applicant, scores: { "Русский язык": 85 } };
        const unconfirmed = matchProgram(list[i], incomplete, funding, year);
        expect(unconfirmed).toEqual(
          matchProgram(program, incomplete, funding, year),
        );
        expect(unconfirmed.consideredScore).toBeNull();
      }
    }
    expect(list[0]).not.toHaveProperty("passingHistory");
    expect(list[0].passingScoreValue).not.toHaveProperty("sourceUrl");
  });
});
