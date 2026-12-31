import { describe, expect, it } from "vitest";
import { calculateCompleteness } from "./completeness";
import { matchProgram } from "./matching";
import { programs } from "../data";
import type { ScoreSet } from "./types";

const hse = programs.find((program) => program.slug === "hse-economics")!;
const profile = (
  scores: Record<string, number>,
  extra: Partial<ScoreSet> = {},
): ScoreSet => ({
  id: "test",
  name: "Тест",
  scores,
  individualAchievements: 0,
  updatedAt: "2026-08-05T00:00:00.000Z",
  ...extra,
});

describe("детерминированный подбор", () => {
  it("прибавляет общие достижения только по проверенным правилам выбранной кампании", () => {
    const contests = programs.filter((p) => p.nextIntake?.year === 2027);
    expect(contests).toHaveLength(27);
    for (const program of contests) {
      const { funding, requirements } = program.nextIntake!;
      const scores = profile(
        Object.fromEntries(
          requirements.flat().map(({ subject }) => [subject, 100]),
        ),
        { individualAchievements: 7 },
      );
      const result = matchProgram(program, scores, funding, 2027);
      expect(result.consideredScore, program.slug).toBe(307);
      expect(result.margin).toBeNull();
      expect(
        matchProgram(
          program,
          scores,
          funding === "paid" ? "budget" : "paid",
          2027,
        ).consideredScore,
      ).toBeNull();
      const withoutLimit = {
        ...program,
        individualAchievementsMax: {
          value: 10,
          year: 2026,
          status: "verified" as const,
        },
        nextIntake: { ...program.nextIntake!, achievements: undefined },
      };
      expect(
        matchProgram(withoutLimit, scores, funding, 2027).consideredScore,
      ).toBeNull();
      expect(
        matchProgram(
          withoutLimit,
          { ...scores, individualAchievements: 0 },
          funding,
          2027,
        ).consideredScore,
      ).toBe(300);
      expect(
        matchProgram(
          program,
          { ...scores, individualAchievements: 11 },
          funding,
          2027,
        ).consideredScore,
      ).toBeNull();
    }
  });
  it("достижения не компенсируют недобор по обязательному предмету в КИУ", () => {
    const kiu = programs.find((p) => p.slug === "kiu-38-03-04-evening")!;
    const scores = profile(
      { "Русский язык": 54, Обществознание: 70, История: 86 },
      { individualAchievements: 10 },
    );
    const result = matchProgram(kiu, scores, "paid", 2027);
    expect(result.category).toBe("insufficient");
    expect(result.missing.join(" ")).toContain("минимум 55");
    expect(result.margin).toBeNull();
  });

  it("считает только выбранный набор, основу и подтверждённую шкалу", () => {
    const gps = programs.find(
      (p) => p.nextIntake?.year === 2027 && p.code === "40.05.03",
    )!;
    const scores = profile({
      "Русский язык": 73,
      Обществознание: 75,
      История: 55,
      Информатика: 80,
    });
    const history = {
      ...gps.passingScoreValue,
      year: 2026,
      value: 210,
      status: "verified" as const,
      examScale: 300,
    };
    const candidate = { ...gps, paidPassingHistory: [history] };
    const check = (p: typeof candidate) =>
      matchProgram(p, scores, "paid", 2027);
    expect(check(candidate)).toMatchObject({
      consideredScore: 228,
      margin: null,
    });
    const linked = {
      ...candidate,
      nextIntake: {
        ...gps.nextIntake!,
        comparableWith: {
          year: 2026 as const,
          programSlug: gps.slug,
          form: gps.form,
          campus: gps.campus!,
          universitySlug: gps.universitySlug,
          code: gps.code,
          funding: "paid" as const,
          section: "Сопоставление в тестовом документе",
        },
      },
    };
    expect(check(linked)).toMatchObject({
      consideredScore: 228,
      margin: null,
    });
    const confirmed = {
      ...linked,
      nextIntake: { ...linked.nextIntake, places: 12 },
    };
    expect(check(confirmed)).toMatchObject({
      eligibility: "eligible",
      consideredScore: 228,
      margin: 18,
      referenceYear: 2026,
    });
    const changed = {
      ...confirmed,
      nextIntake: {
        ...confirmed.nextIntake,
        requirements: [
          ...confirmed.nextIntake.requirements.slice(0, 2),
          [{ subject: "Физика" as const, minimum: 36 }],
        ],
      },
    };
    expect(
      matchProgram(
        changed,
        profile({ ...scores.scores, Физика: 81 }),
        "paid",
        2027,
      ),
    ).toMatchObject({
      consideredScore: 229,
      margin: null,
    });
    expect(
      check({
        ...confirmed,
        dviValue: { ...confirmed.dviValue, status: "pending_review" },
      }).margin,
    ).toBeNull();
    expect(
      matchProgram(
        gps,
        profile({ "Русский язык": 73, Обществознание: 75, История: 20 }),
        "paid",
        2027,
      ).eligibility,
    ).toBe("unknown");
    expect(
      check({
        ...confirmed,
        paidPassingHistory: [{ ...history, examScale: 400 }],
      }).margin,
    ).toBeNull();
    expect(
      check({ ...confirmed, campus: "Другая площадка" }).margin,
    ).toBeNull();
    expect(check({ ...confirmed, form: "Заочная" }).margin).toBeNull();
    expect(
      check({ ...linked, nextIntake: { ...linked.nextIntake, places: 0 } })
        .consideredScore,
    ).toBeNull();
    expect(
      matchProgram(linked, scores, "budget", 2027).consideredScore,
    ).toBeNull();
    expect(matchProgram(hse, scores, "paid", 2027).consideredScore).toBeNull();
    expect(
      matchProgram(
        {
          ...gps,
          budgetPlacesValue: {
            ...gps.budgetPlacesValue,
            status: "verified",
            value: 0,
          },
        },
        scores,
        "budget",
      ).consideredScore,
    ).toBeNull();
  });
  it("оставляет сумму без запаса при неподтверждённых местах", () => {
    const math = programs.find((program) => program.slug === "hse-math")!;
    const fact = math.budgetPlacesValue;
    for (const budgetPlacesValue of [
      undefined,
      { ...fact, year: 2025 },
      { ...fact, status: "pending_review" as const },
      { ...fact, status: "conflicting_sources" as const },
      { ...fact, value: null },
    ]) {
      expect(
        matchProgram(
          { ...math, budgetPlacesValue },
          profile({
            Математика: 75,
            "Русский язык": 65,
            Физика: 69,
            Информатика: 70,
          }),
        ),
      ).toMatchObject({ consideredScore: 210, margin: null });
    }
  });
  it("checks HSE alternatives without treating the paid archive as a current minimum", () => {
    const math = programs.find((program) => program.slug === "hse-math")!;
    expect(math.paidPassingHistory?.[0].value).toBe(250);
    const scores = { Математика: 75, "Русский язык": 65, Физика: 69 };
    expect(matchProgram(math, profile(scores)).eligibility).toBe("ineligible");
    const result = matchProgram(math, profile({ ...scores, Информатика: 70 }));
    expect(result.eligibility).toBe("eligible");
    expect(result.consideredScore).toBe(210);
    expect(result.passingScore).toBe(282);
    expect(result.margin).toBe(-72);
    expect(result.referenceYear).toBe(2025);
  });
  it("выбирает лучший допустимый альтернативный предмет", () => {
    const result = matchProgram(
      hse,
      profile({
        Математика: 95,
        "Русский язык": 95,
        Обществознание: 70,
        Информатика: 95,
      }),
    );
    expect(result.consideredScore).toBe(285);
    expect(result.reasons.join(" ")).toContain("Информатика");
  });

  it("не оценивает программу при балле ниже официального минимума", () => {
    const result = matchProgram(
      hse,
      profile({ Математика: 64, "Русский язык": 100, Информатика: 100 }),
    );
    expect(result.category).toBe("insufficient");
    expect(result.missing.join(" ")).toContain("минимум 65");
  });

  it("не даёт уверенную категорию без проходного балла", () => {
    const withoutScore = {
      ...hse,
      passingScore: null,
      passingScoreValue: {
        ...hse.passingScoreValue,
        value: null,
        status: "not_published" as const,
      },
    };
    const result = matchProgram(
      withoutScore,
      profile({
        Математика: 100,
        "Русский язык": 100,
        Обществознание: 100,
        "Иностранный язык": 100,
        Информатика: 100,
        История: 100,
      }),
    );
    expect(result.category).toBe("insufficient");
    expect(result.missing.join(" ")).toContain("проходной балл");
  });

  it("требует ДВИ и учитывает его отдельно", () => {
    const msu = {
      ...hse,
      dvi: "Математика",
      dviValue: {
        ...hse.dviValue,
        value: "Математика",
        status: "verified" as const,
      },
      dviMax: { ...hse.dviMax, value: 100, status: "verified" as const },
      dviMinimum: { ...hse.dviMax, value: 50, status: "verified" as const },
    };
    const without = matchProgram(
      msu,
      profile({ Математика: 100, "Русский язык": 100, Информатика: 100 }),
    );
    const withDvi = matchProgram(
      msu,
      profile(
        { Математика: 100, "Русский язык": 100, Информатика: 100 },
        { dviScore: 80, dviProgramSlug: msu.slug },
      ),
    );
    expect(without.category).toBe("insufficient");
    expect(withDvi.consideredScore).toBe(380);
  });

  it("отказывается от уверенной оценки для устаревшего ориентира", () => {
    const stale = {
      ...hse,
      passingScoreValue: {
        ...hse.passingScoreValue,
        status: "outdated" as const,
      },
    };
    expect(
      matchProgram(
        stale,
        profile({ Математика: 100, "Русский язык": 100, Информатика: 100 }),
      ).category,
    ).toBe("insufficient");
  });
});

describe("полнота карточки", () => {
  it("считает результат по весам и возвращает список пробелов", () => {
    const result = calculateCompleteness(hse);
    expect(result.total).toBe(100);
    expect(result.percent).toBeGreaterThan(50);
    expect(result.missing).toContain("квоты");
  });

  it("не считает pending_review заполненным полем", () => {
    const partial = {
      ...hse,
      tuitionValue: { ...hse.tuitionValue, status: "pending_review" as const },
    };
    expect(calculateCompleteness(partial).percent).toBeLessThan(
      calculateCompleteness(hse).percent,
    );
  });
});

describe("очные конкурсы МЭИ и РУДН 2026", () => {
  const ids = ["mpei-applied-informatics", "rudn-ami"];
  const required = { Математика: 40, "Русский язык": 40 };

  it.each(ids)("применяет отдельные минимумы альтернатив в %s", (id) => {
    const program = programs.find((item) => item.id === id)!;
    const physics = matchProgram(
      program,
      profile({ ...required, Физика: 41 }, { individualAchievements: 10 }),
    );
    expect(physics.eligibility).toBe("eligible");
    expect(physics.consideredScore).toBe(131);
    const informatics = matchProgram(
      program,
      profile({ ...required, Информатика: 45 }),
    );
    expect(informatics.eligibility).toBe("ineligible");
    expect(informatics.blockers).toContain("Информатика: 45, минимум 46");
    expect(
      matchProgram(program, profile({ ...required, Информатика: 46 }))
        .consideredScore,
    ).toBe(126);
    expect(program.minScore).toBeNull();
  });

  it("сравнивает балл МЭИ с ориентиром 2025 и сохраняет результат 2026 в истории", () => {
    const program = programs.find((item) => item.id === ids[0])!;
    const result = matchProgram(
      program,
      profile({ Математика: 90, "Русский язык": 90, Информатика: 90 }),
    );
    expect(result.eligibility).toBe("eligible");
    expect(result.passingScore).toBe(261);
    expect(result.margin).toBe(9);
    expect(program.passingScoreValue.year).toBe(2025);
    expect(
      program.passingHistory.find((row) => row.year === 2026),
    ).toMatchObject({
      value: 269,
      year: 2026,
      sourceUrl: "https://pk.mpei.ru/inform/enrolled35ebacc.html",
    });
    expect(program.quotas.general.value).toBeNull();
  });

  it("оценивает минимумы РУДН без сравнения с многопрофильным конкурсом 2025", () => {
    const program = programs.find((item) => item.id === ids[1])!;
    const result = matchProgram(
      program,
      profile({ Математика: 90, "Русский язык": 90, Информатика: 90 }),
    );
    expect(result.eligibility).toBe("eligible");
    expect(result.consideredScore).toBe(270);
    expect(result.margin).toBeNull();
    expect(result.passingScore).toBeNull();
    expect(program.passingHistory).toHaveLength(0);
    expect(program.quotas.general).toMatchObject({
      status: "conflicting_sources",
      value: null,
    });
    expect(program.paidPlacesValue.value).toBe(17);
    expect(program.tuitionValue.value).toBe(285_000);
  });

  it("оставляет неполные конкурсы в редакционной очереди", () => {
    for (const id of [...ids, "rea-international-law", "mephi-nuclear"]) {
      const program = programs.find((item) => item.id === id)!;
      expect(program.trust.status).toBe("pending_review");
      expect(program.verified).toBe(false);
    }
  });
});
