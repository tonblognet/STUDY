import type { Program } from "@/lib/data";
import { MATCH_RULES } from "./constants";
import {
  additionalExamKey,
  getAdditionalExams,
  isCurrentFact,
  noIntake,
  type AdditionalExamProgram,
} from "./exams";
import type { FactValue, Funding, MatchResult, ScoreSet } from "./types";
import type { NextIntake } from "./next-intake";

export type MatchProgramInput = AdditionalExamProgram &
  Pick<Program, "slug" | "universityShort" | "passingScoreExamScale"> & {
    trust: Pick<Program["trust"], "dataYear">;
    nextIntake?: NextIntake;
    universitySlug?: string;
    campus?: string | null;
    form?: string;
    code?: string;
    budgetPlacesValue?: FactValue<number>;
    paidPlacesValue?: FactValue<number>;
    quotas?: { general: FactValue<number> };
    passingHistory?: (FactValue<number> & { examScale?: number })[];
    examRequirements: {
      subjects: string[];
      foreignLanguages?: string[];
      required: boolean;
      minimum: FactValue<number>;
      subjectMinimums?: Record<string, FactValue<number>>;
      paidSubjectMinimums?: Record<string, FactValue<number>>;
    }[];
    individualAchievementsMax: FactValue<number>;
    passingScoreValue: FactValue<number>;
    paidPassingHistory?: (FactValue<number> & { examScale?: number })[];
  };

const validScore = (value: unknown): value is number =>
  typeof value === "number" &&
  Number.isInteger(value) &&
  value >= 0 &&
  value <= 100;

// A confirmed absence of a general round (e.g. all places taken at the
// priority stage) differs from an unpublished score. Keep the original plan.
export function noGeneralCompetition(program: MatchProgramInput, year: number) {
  return (
    noIntake(program.quotas?.general, year) ||
    !!program.passingHistory?.some(
      (point) => point.year === year && point.status === "not_applicable",
    )
  );
}

type Candidate = { subject: string; score: number; minimum: number };

// Maximize a complete assignment without counting the same subject twice.
function bestAssignment(groups: Candidate[][]): Candidate[] | null {
  const memo = new Map<string, Candidate[] | null>();
  function visit(index: number, used: Set<string>): Candidate[] | null {
    if (index === groups.length) return [];
    const key = `${index}:${[...used].sort().join("|")}`;
    if (memo.has(key)) return memo.get(key)!;
    let best: Candidate[] | null = null;
    for (const candidate of groups[index]) {
      if (used.has(candidate.subject)) continue;
      const rest = visit(index + 1, new Set([...used, candidate.subject]));
      if (rest === null) continue;
      const next = [candidate, ...rest];
      if (
        best === null ||
        next.reduce((sum, item) => sum + item.score, 0) >
          best.reduce((sum, item) => sum + item.score, 0)
      )
        best = next;
    }
    memo.set(key, best);
    return best;
  }
  return visit(0, new Set());
}

// A reviewed link alone does not survive a change of exams. Compare the
// choices within each group independently of the order used in the document.
function sameEgeGroups(program: MatchProgramInput, rules: NextIntake) {
  const key = (groups: string[][]) =>
    JSON.stringify(
      groups.map((group) => JSON.stringify([...group].sort())).sort(),
    );
  return (
    program.dviValue.status === "not_applicable" &&
    program.dviValue.year === program.trust.dataYear &&
    !getAdditionalExams(program, rules.funding).length &&
    program.examRequirements.every(
      (group) => group.required && !group.foreignLanguages?.length,
    ) &&
    key(program.examRequirements.map((group) => group.subjects)) ===
      key(rules.requirements.map((group) => group.map((exam) => exam.subject)))
  );
}

function intakeInput(
  program: MatchProgramInput,
  year: number,
  funding: Funding,
): MatchProgramInput {
  const intake = program.nextIntake;
  const rules =
    intake?.year === year &&
    intake.funding === funding &&
    intake.status === "verified" &&
    intake.path === "ege"
      ? intake
      : undefined;
  const link = rules?.comparableWith;
  const comparable =
    link &&
    link.year === year - 1 &&
    link.year === program.trust.dataYear &&
    link.universitySlug === program.universitySlug &&
    link.programSlug === program.slug &&
    link.code === program.code &&
    link.form === program.form &&
    link.campus === program.campus &&
    link.funding === funding &&
    rules &&
    sameEgeGroups(program, rules) &&
    link.section.trim();
  const history = comparable
    ? (funding === "paid"
        ? program.paidPassingHistory
        : program.passingHistory
      )?.filter((h) => h.year === year - 1)
    : [];
  const reference = history?.length === 1 ? history[0] : undefined;
  const unknown = {
    year,
    status: "not_published" as const,
    value: null,
    sourceUrl: rules?.source.url ?? "",
  };
  const places =
    rules?.places === undefined
      ? unknown
      : {
          ...unknown,
          value: rules.places,
          status: "verified" as const,
        };
  return {
    slug: program.slug,
    universityShort: program.universityShort,
    trust: { dataYear: year },
    ...(funding === "paid"
      ? { paidPlacesValue: places }
      : { budgetPlacesValue: places }),
    examRequirements:
      rules?.requirements.map((options) => {
        const minimums = Object.fromEntries(
          options.map(({ subject, minimum }) => [
            subject,
            { year, value: minimum, status: "verified" as const },
          ]),
        );
        return {
          subjects: options.map((o) => o.subject),
          required: true,
          minimum: unknown,
          ...(funding === "paid"
            ? { paidSubjectMinimums: minimums }
            : { subjectMinimums: minimums }),
        };
      }) ?? [],
    dviValue: {
      ...unknown,
      status: rules ? "not_applicable" : "not_published",
    },
    dviMax: unknown,
    individualAchievementsMax: rules?.achievements
      ? {
          year: rules.achievements.year,
          status: rules.achievements.status,
          value: rules.achievements.maximum,
        }
      : unknown,
    passingScoreValue:
      funding === "budget" && reference
        ? reference
        : { ...unknown, year: year - 1 },
    passingScoreExamScale: reference?.examScale ?? null,
    paidPassingHistory: funding === "paid" && reference ? [reference] : [],
  };
}

export function matchProgram<T extends MatchProgramInput>(
  program: T,
  scoreSet: ScoreSet,
  funding: Funding = "budget",
  year = program.trust.dataYear,
): MatchResult {
  return evaluate(
    year === program.trust.dataYear
      ? program
      : intakeInput(program, year, funding),
    scoreSet,
    funding,
    year !== program.trust.dataYear,
  );
}

function evaluate(
  program: MatchProgramInput,
  scoreSet: ScoreSet,
  funding: Funding,
  checkingIntake: boolean,
): MatchResult {
  const year = program.trust.dataYear;
  const blockers: string[] = [];
  const requirementsMissing: string[] = [];
  const comparisonMissing: string[] = [];
  const scoreMissing: string[] = [];
  const reasons: string[] = [];
  const places =
    funding === "budget" ? program.budgetPlacesValue : program.paidPlacesValue;
  if (noIntake(places, year))
    blockers.push(
      places?.status === "not_applicable"
        ? `для выбранной формы оплаты в ${year} году нет набора`
        : `для выбранной формы оплаты в ${year} году предусмотрено 0 мест`,
    );
  const required = program.examRequirements.filter((item) => item.required);
  if (!required.length)
    requirementsMissing.push(
      "официальный набор вступительных испытаний не сопоставлен",
    );
  if (
    required.length > 10 ||
    required.some((item) => item.subjects.length > 10)
  )
    requirementsMissing.push(
      "набор испытаний выходит за поддерживаемые границы расчёта",
    );

  const groups = required.slice(0, 10).map((requirement) => {
    const entered = requirement.subjects
      .slice(0, 10)
      .filter((subject) => scoreSet.scores?.[subject] !== undefined);
    const eligible: Candidate[] = [];
    const unknown: string[] = [];
    const failed: string[] = [];
    let needsLanguage = false;
    for (const subject of entered) {
      if (subject === "Иностранный язык" && requirement.foreignLanguages) {
        if (!scoreSet.foreignLanguage) {
          needsLanguage = true;
          continue;
        }
        if (!requirement.foreignLanguages.includes(scoreSet.foreignLanguage)) {
          failed.push(
            `принимаются языки: ${requirement.foreignLanguages.join(", ")}`,
          );
          continue;
        }
      }
      const score = scoreSet.scores[subject];
      const minimum =
        funding === "paid"
          ? requirement.paidSubjectMinimums?.[subject]
          : requirement.subjectMinimums
            ? requirement.subjectMinimums[subject]
            : requirement.minimum;
      if (!validScore(score))
        unknown.push(`${subject}: введите целое число от 0 до 100`);
      else if (!isCurrentFact(minimum, year) || !validScore(minimum.value))
        unknown.push(`нет проверенного минимума ${year} года: ${subject}`);
      else if (score < minimum.value)
        failed.push(`${subject}: ${score}, минимум ${minimum.value}`);
      else eligible.push({ subject, score, minimum: minimum.value });
    }
    if (!entered.length)
      requirementsMissing.push(
        `не введён предмет: ${requirement.subjects.join(" или ")}`,
      );
    else if (!eligible.length) {
      if (checkingIntake && entered.length < requirement.subjects.length)
        unknown.push(
          `осталось проверить: ${requirement.subjects.filter((s) => !entered.includes(s)).join(" или ")}`,
        );
      if (needsLanguage) unknown.push("выбери иностранный язык ЕГЭ");
      if (unknown.length) requirementsMissing.push(...unknown);
      else blockers.push(...failed);
    } else if (unknown.length) scoreMissing.push(...unknown);
    return eligible;
  });
  const supportedSubjects =
    new Set(groups.flatMap((group) => group.map((item) => item.subject)))
      .size <= 10;
  if (!supportedSubjects)
    requirementsMissing.push("слишком много разных предметов для расчёта");
  const assignment = supportedSubjects ? bestAssignment(groups) : null;
  if (
    supportedSubjects &&
    required.length &&
    groups.every((group) => group.length) &&
    !assignment
  ) {
    const missingAlternatives = [
      ...new Set(
        required.flatMap((requirement) =>
          requirement.subjects.filter(
            (subject) => scoreSet.scores?.[subject] === undefined,
          ),
        ),
      ),
    ];
    (scoreMissing.length || missingAlternatives.length
      ? requirementsMissing
      : blockers
    ).push("один предмет нельзя зачесть дважды в разных группах испытаний");
    if (missingAlternatives.length)
      requirementsMissing.push(
        `для отдельного зачёта нужны результаты альтернатив: ${missingAlternatives.join(" или ")}`,
      );
  }
  let examTotal = 0;
  for (const selected of assignment ?? []) {
    examTotal += selected.score;
    reasons.push(
      `учтён предмет: ${selected.subject} — ${selected.score}; минимум ${selected.minimum}`,
    );
  }
  if (program.examRequirements.some((item) => !item.required))
    reasons.push("необязательные группы не добавляются к конкурсной сумме");

  const exams = getAdditionalExams(program, funding);
  let examScale = required.length * 100;
  if (
    !exams.length &&
    !(
      program.dviValue.status === "not_applicable" &&
      program.dviValue.year === year
    )
  )
    requirementsMissing.push(
      `не подтверждено наличие или отсутствие ДВИ в ${year} году`,
    );
  for (const exam of exams) {
    const label = exam.title.value ?? "дополнительное испытание";
    const legacy =
      exam.id === "dvi" && scoreSet.dviProgramSlug === program.slug
        ? scoreSet.dviScore
        : undefined;
    const score =
      scoreSet.additionalExamScores?.[additionalExamKey(program, exam)] ??
      legacy;
    if (
      !isCurrentFact(exam.title, year) ||
      !isCurrentFact(exam.minimum, year) ||
      !isCurrentFact(exam.maximum, year) ||
      !validScore(exam.minimum.value) ||
      !validScore(exam.maximum.value) ||
      exam.maximum.value < exam.minimum.value ||
      exam.maximum.value === 0
    ) {
      requirementsMissing.push(
        `нет проверенного названия, минимума или максимума ДВИ «${label}» за ${year} год`,
      );
      continue;
    }
    examScale += exam.maximum.value;
    if (!validScore(score))
      requirementsMissing.push(
        `нужен результат ДВИ «${label}» для ${program.universityShort}: целое число от 0 до ${exam.maximum.value}`,
      );
    else if (score > exam.maximum.value)
      requirementsMissing.push(
        `балл ДВИ «${label}» выше официального максимума ${exam.maximum.value}`,
      );
    else if (score < exam.minimum.value)
      blockers.push(
        `ДВИ: ${score}, минимум ${exam.minimum.value} («${label}»)`,
      );
    else {
      examTotal += score;
      reasons.push(`ДВИ «${label}»: ${score}; минимум ${exam.minimum.value}`);
    }
  }

  const eligibility = blockers.length
    ? "ineligible"
    : requirementsMissing.length
      ? "unknown"
      : "eligible";
  let achievements = 0;
  const requested = scoreSet.individualAchievements;
  if (!Number.isInteger(requested) || requested < 0 || requested > 10)
    scoreMissing.push(
      "индивидуальные достижения: введите целое число от 0 до 10",
    );
  else if (requested > 0) {
    const limit = program.individualAchievementsMax;
    if (
      !isCurrentFact(limit, year) ||
      !Number.isInteger(limit.value) ||
      limit.value < 0 ||
      limit.value > 10
    )
      scoreMissing.push(
        `нет проверенного лимита индивидуальных достижений за ${year} год`,
      );
    else {
      achievements = Math.min(requested, limit.value);
      reasons.push(
        `индивидуальные достижения: учтено ${achievements} из ${requested}; лимит ${limit.value}`,
      );
    }
  }
  const consideredScore =
    eligibility === "eligible" && !scoreMissing.length
      ? examTotal + achievements
      : null;
  const paidReference = program.paidPassingHistory?.find(
    (p) => p.year === year - 1,
  );
  const historical =
    funding === "paid" ? paidReference : program.passingScoreValue;
  const scale =
    funding === "paid"
      ? paidReference?.examScale
      : program.passingScoreExamScale;
  const passingScore =
    historical?.status === "verified" && historical.value !== null
      ? historical.value
      : null;
  if (passingScore === null)
    comparisonMissing.push("проверенный проходной балл не опубликован");
  else if (historical && historical.year !== year - 1)
    comparisonMissing.push(
      `проходной балл относится к ${historical.year} году; нужен ориентир кампании ${year - 1}`,
    );
  if (scale == null || scale !== examScale)
    comparisonMissing.push(
      `шкала проходного балла не сопоставима с набором испытаний ${year} года или не проверена`,
    );
  if (funding === "budget" && noGeneralCompetition(program, year))
    comparisonMissing.push(
      `в ${year} году нет основных конкурсных мест на бюджете`,
    );
  if (
    (!isCurrentFact(places, year) ||
      !Number.isInteger(places.value) ||
      places.value <= 0) &&
    passingScore !== null
  )
    comparisonMissing.push(
      `для выбранной формы оплаты набор ${year} года не подтверждён`,
    );
  const margin =
    consideredScore !== null &&
    passingScore !== null &&
    !comparisonMissing.length
      ? consideredScore - passingScore
      : null;
  if (consideredScore !== null)
    reasons.push(`сумма учитываемых баллов: ${consideredScore}`);
  if (margin !== null && historical)
    reasons.push(
      `ориентир — проходной балл ${passingScore} за ${historical.year} год`,
    );
  reasons.push(
    "проверка минимумов не подтверждает право подачи документов и не гарантирует зачисление; иные условия уточняйте в приёмной комиссии",
  );

  return {
    eligibility,
    blockers,
    requirementsMissing: [...requirementsMissing, ...scoreMissing],
    comparisonMissing,
    category:
      margin === null
        ? "insufficient"
        : margin >= MATCH_RULES.highMargin
          ? "high"
          : margin >= 0
            ? "competitive"
            : "ambitious",
    consideredScore,
    funding,
    referenceYear: historical?.year ?? null,
    passingScore,
    margin,
    // Historical records do not carry per-year comparable exam structures.
    trend: null,
    reasons,
    missing: [
      ...blockers,
      ...requirementsMissing,
      ...scoreMissing,
      ...comparisonMissing,
    ],
  };
}

export function groupMatches<T extends MatchProgramInput>(
  programs: T[],
  scoreSet: ScoreSet,
  funding: Funding = "budget",
  year?: number,
) {
  const order = { eligible: 0, unknown: 1, ineligible: 2 };
  return programs
    .map((program) => ({
      program,
      match: matchProgram(program, scoreSet, funding, year),
    }))
    .sort(
      (a, b) =>
        order[a.match.eligibility] - order[b.match.eligibility] ||
        (b.match.margin ?? -Infinity) - (a.match.margin ?? -Infinity) ||
        a.program.slug.localeCompare(b.program.slug),
    );
}
