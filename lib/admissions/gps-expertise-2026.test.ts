import { createHash } from "node:crypto";
import { expect, it } from "vitest";
import gpsExpertise from "@/data-sources/universities/academy-gps/expertise-2026.json";
import { programs } from "../data";
import { matchProgram } from "./matching";

it("принимает информатику вместо истории на платной судебной экспертизе ГПС в 2026 году и исключает ведомственный бюджет", () => {
  const p = programs.find((p) => p.slug === "academy-gps-40-05-03-full-time")!;
  const profile = {
    id: "test",
    name: "Тест",
    updatedAt: "2026-12-29",
    individualAchievements: 0,
    scores: { "Русский язык": 73, Обществознание: 75, Информатика: 80 },
  };
  expect(matchProgram(p, profile, "paid", 2026)).toMatchObject({
    consideredScore: 228,
    margin: null,
    eligibility: "eligible",
  });
  expect(
    matchProgram(
      p,
      { ...profile, scores: { ...profile.scores, Информатика: 39 } },
      "paid",
      2026,
    ).eligibility,
  ).toBe("ineligible");
  expect(
    matchProgram(
      p,
      { ...profile, scores: { ...profile.scores, История: 91 } },
      "paid",
      2026,
    ).consideredScore,
  ).toBe(239);
  expect(matchProgram(p, profile, "budget", 2026)).toMatchObject({
    consideredScore: null,
    margin: null,
    eligibility: "ineligible",
  });
  expect(
    createHash("sha256")
      .update(JSON.stringify(gpsExpertise.extract))
      .digest("hex"),
  ).toBe(gpsExpertise.sourceSha256);
  expect(p.examRequirements[0].paidSubjectMinimums?.Информатика).toMatchObject({
    year: 2026,
    value: 40,
    status: "verified",
    sourceSection: gpsExpertise.locator,
    sourceUrl: gpsExpertise.sourceUrl,
    sourcePage: 33,
  });
});
