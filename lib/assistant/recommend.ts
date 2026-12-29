import { matchProgram } from "@/lib/admissions/matching";
import { isReviewed } from "@/lib/admissions/completeness";
import { getAdditionalExams, isCurrentFact } from "@/lib/admissions/exams";
import { counted } from "@/lib/ui/format";
import type { IndexedRow } from "@/lib/catalog/search";
import type { DirectoryDetails } from "@/lib/directory/model";
import type { Program } from "@/lib/data";
import type { Answer, Question } from "./contract";
import { parseIntent, wantsConsultation, type Index } from "./intent";
import type { topicsIn } from "./interests";
import { admissionAnswer } from "./admission-answer";

type Intent = ReturnType<typeof parseIntent>;
type Result = Answer["results"][number];

function scoreFor(program: Program, paid: boolean) {
  const places = paid ? program.paidPlacesValue : program.budgetPlacesValue;
  if (
    places?.year === program.trust.dataYear &&
    places.status === "not_published"
  )
    return null;
  if (
    !paid &&
    isCurrentFact(program.quotas?.general, program.trust.dataYear) &&
    program.quotas.general.value === 0
  )
    return null;
  const score = paid
    ? program.paidPassingHistory?.find(
        (p) => p.year === program.trust.dataYear - 1,
      )
    : program.passingScoreValue;
  return score?.status === "verified" &&
    score.value !== null &&
    /^https?:\/\//.test(score.sourceUrl)
    ? score
    : null;
}

function result(
  row: IndexedRow,
  program: Program | undefined,
  paid: boolean,
  comparableScore?: number,
): Result {
  const facts: Result["facts"] = [];
  if (program && isReviewed(program)) {
    const places = paid ? program.paidPlacesValue : program.budgetPlacesValue;
    if (
      places.status === "verified" &&
      places.value !== null &&
      places.value > 0 &&
      /^https?:\/\//.test(places.sourceUrl)
    )
      facts.push({
        label:
          (paid ? "Платных мест" : "Бюджетных мест") +
          " " +
          places.value +
          " · " +
          places.year,
        url: places.sourceUrl,
      });
    const score = scoreFor(program, paid);
    if (score)
      facts.push({
        label:
          (paid ? "Проходной на платное" : "Проходной на бюджет") +
          " " +
          score.value +
          " · " +
          score.year +
          (comparableScore === undefined ? "" : " · у тебя " + comparableScore),
        url: score.sourceUrl,
      });
  }
  return {
    title: row.title,
    href: row.href,
    university: row.universityName,
    city: row.city,
    facts,
  };
}

function hasConfirmedExams(program: Program, funding: "paid" | "budget") {
  const exams = getAdditionalExams(program, funding);
  const year = program.trust.dataYear;
  return (
    exams.length > 0 &&
    exams.every(
      (exam) =>
        isCurrentFact(exam.title, year) &&
        isCurrentFact(exam.minimum, year) &&
        isCurrentFact(exam.maximum, year) &&
        Number.isInteger(exam.minimum.value) &&
        Number.isInteger(exam.maximum.value) &&
        exam.minimum.value >= 0 &&
        exam.maximum.value > 0 &&
        exam.maximum.value <= 100 &&
        exam.minimum.value <= exam.maximum.value,
    )
  );
}

function byExam(
  program: Program,
  intent: Intent,
): false | { comparableScore?: number } {
  const requirements = program.examRequirements.filter((r) => r.required);
  if (intent.subjects.length && !requirements.length) return false;
  // With a full list, any valid subset can count. An extra ЕГЭ does not
  // disqualify an applicant. A partial list still narrows by each subject.
  if (
    intent.subjects.length < 3 &&
    !intent.subjects.every((name) =>
      requirements.some((r) => r.subjects.includes(name)),
    )
  )
    return false;
  if (
    intent.subjects.length >= 3 &&
    !requirements.every((r) =>
      r.subjects.some((name) => intent.subjects.includes(name)),
    )
  )
    return false;
  if (!Object.keys(intent.scores).length) return {};
  const match = matchProgram(
    program,
    {
      id: "assistant",
      name: "Скаут",
      scores: intent.scores,
      individualAchievements: 0,
      updatedAt: "",
    },
    intent.funding || "budget",
  );
  if (match.eligibility === "ineligible") return false;
  if (
    match.eligibility === "unknown" &&
    Object.keys(intent.scores).length >= 3
  ) {
    // The chat never supplies ДВИ marks. Each verified extra exam accounts
    // for one missing result. A further gap means ЕГЭ eligibility is unknown.
    if (
      !hasConfirmedExams(program, intent.funding || "budget") ||
      match.requirementsMissing.length !==
        getAdditionalExams(program, intent.funding || "budget").length
    )
      return false;
  }
  return {
    comparableScore:
      match.margin !== null ? (match.consideredScore ?? undefined) : undefined,
  };
}

function shortlist(intent: Intent, index: Index, programs: Program[]) {
  const bySlug = new Map(programs.map((p) => ["p:" + p.slug, p]));
  const groups = new Set(intent.topics.flatMap((t) => t.groups));
  const terms = intent.term.split(" ").filter(Boolean);
  const candidates: {
    row: IndexedRow;
    program?: Program;
    rank: number;
    comparableScore?: number;
  }[] = [];
  const paid = intent.funding === "paid";
  for (const row of index.rows) {
    const afterSchool =
      row.level === "bachelor" ||
      row.level === "specialist" ||
      row.level === "basic";
    if (
      (intent.city && row.city !== intent.city) ||
      (intent.region && row.region !== intent.region) ||
      (intent.university && row.universitySlug !== intent.university) ||
      (intent.code && row.code !== intent.code) ||
      (groups.size && !groups.has(row.group)) ||
      (terms.length && !terms.every((term) => row.text.includes(term))) ||
      (intent.level
        ? row.level !== intent.level
        : !intent.code && !afterSchool) ||
      (intent.form && !row.forms.includes(intent.form)) ||
      (intent.funding && !row[intent.funding])
    )
      continue;
    const program = bySlug.get(row.id);
    let rank =
      (row.verified ? 24 : row.kind === "program" ? 4 : 0) +
      (afterSchool ? 3 : 0) +
      (row.budget?.places && !paid ? 1 : 0) +
      (intent.titleHints.some((hint) => row.titleText.includes(hint))
        ? 14
        : 0) +
      (intent.topics.some((topic) => topic.clue.test(row.titleText)) ? 5 : 0);
    let comparableScore: number | undefined;
    if (intent.subjects.length || intent.total !== undefined) {
      if (!program || !isReviewed(program)) continue;
      const match = byExam(program, intent);
      if (!match) continue;
      comparableScore = match.comparableScore;
      if (comparableScore !== undefined) rank += 4;
      if (intent.total !== undefined) {
        // A sum of ЕГЭ marks cannot include an institution's own exam.
        if (getAdditionalExams(program, paid ? "paid" : "budget").length > 0)
          continue;
        const previous = scoreFor(program, paid);
        const scale = paid
          ? program.paidPassingHistory?.find((p) => p.year === previous?.year)
              ?.examScale
          : program.passingScoreExamScale;
        // A single sum cannot establish eligibility. Compare only a known
        // three-exam scale with the immediately preceding campaign.
        if (
          !previous ||
          previous.value === null ||
          previous.year !== program.trust.dataYear - 1 ||
          scale !== 300
        )
          continue;
        rank -= Math.abs(previous.value - intent.total) * 40;
      }
    }
    candidates.push({ row, program, rank, comparableScore });
  }
  candidates.sort((a, b) => b.rank - a.rank);
  const chosen: Result[] = [];
  let needsDvi = false;
  const seen = new Set<string>();
  const universities = new Set<string>();
  for (const unique of [true, false]) {
    for (const { row, program, comparableScore } of candidates) {
      if (
        seen.has(row.href) ||
        (unique && universities.has(row.universitySlug))
      )
        continue;
      seen.add(row.href);
      universities.add(row.universitySlug);
      chosen.push(result(row, program, paid, comparableScore));
      if (
        program &&
        intent.subjects.length &&
        hasConfirmedExams(program, paid ? "paid" : "budget")
      )
        needsDvi = true;
      if (chosen.length === 4) return { results: chosen, needsDvi };
    }
  }
  return { results: chosen, needsDvi };
}

export function recommend(
  input: Question,
  index: Index,
  programs: Program[],
  plus: boolean,
  modelTopics?: ReturnType<typeof topicsIn>,
  directoryDetails?: DirectoryDetails[],
): Answer {
  const consult = wantsConsultation(input);
  const intent = parseIntent(input, index, plus ? modelTopics : undefined);
  const campaign = admissionAnswer(
    input,
    intent,
    index,
    programs,
    directoryDetails,
  );
  if (campaign) return campaign;
  const {
    topics,
    city,
    region,
    university,
    code,
    term,
    subjects,
    total,
    difficulty,
  } = intent;
  const paragraphs: string[] = [];
  const showMatch = subjects.length > 0 || total !== undefined;
  const draft: Answer["draft"] = showMatch
    ? {
        referenceFunding: intent.funding || "budget",
        exams: Object.fromEntries(
          subjects.map((subject) => [subject, intent.scores[subject] ?? null]),
        ),
      }
    : undefined;
  const offerPlus = consult && !plus;
  const hasCriteria =
    city ||
    region ||
    university ||
    code ||
    term ||
    topics.length ||
    showMatch ||
    intent.funding ||
    intent.level ||
    intent.form;
  if (offerPlus) {
    paragraphs.push(
      "Персональный разбор интересов и план поступления входят в «Плюс». Бесплатно найду программы по городу, интересам или ЕГЭ.",
    );
  } else if (consult || (plus && topics.length)) {
    if (topics.length) {
      const selected = new Set(topics.map((topic) => topic.title));
      if (selected.has("Программирование") && selected.has("Дизайн"))
        paragraphs.push(
          "Попробуй разработку интерфейсов. Здесь можно и придумать, как выглядит экран, и запрограммировать его поведение.",
        );
      else if (selected.has("Биология") && selected.has("Химия"))
        paragraphs.push(
          "Начни с биотехнологии. Там можно изучать химические процессы в живых системах и проверять гипотезы в лаборатории.",
        );
      else if (selected.has("Программирование") && selected.has("Математика"))
        paragraphs.push(
          "Обрати внимание на анализ данных. Для поиска закономерностей пригодятся математические модели, а для их проверки — код.",
        );
      for (const topic of topics.slice(0, 2))
        paragraphs.push(topic.title + ". " + topic.action);
      if (difficulty.length)
        paragraphs.push(
          "Сложнее даётся направление «" +
            difficulty[0].title +
            "». Посмотри, какие задания по ней обязательны на первом курсе.",
        );
      paragraphs.push(
        showMatch
          ? "Сохрани интересные варианты, сравни условия приёма и проверь испытания вуза. Для запасного варианта попробуй другой город."
          : "Теперь напиши, какие предметы сдаёшь и сколько баллов ожидаешь по каждому. Так сузим выбор.",
      );
    } else {
      paragraphs.push(
        "Что у тебя получается лучше всего? Назови два любимых занятия и одно, которое даётся с трудом.",
      );
    }
  }
  if (!hasCriteria) {
    if (!paragraphs.length)
      paragraphs.push(
        "Что тебе интересно? Например, напиши «Хочу создавать игры в Петербурге» или перечисли предметы ЕГЭ.",
      );
    return { paragraphs, results: [], offerPlus, showMatch };
  }
  if (total && total > 300) {
    paragraphs.push(
      "Укажи баллы по каждому предмету отдельно, чтобы я учёл набор испытаний.",
    );
    return { paragraphs, results: [], offerPlus, showMatch, draft };
  }
  // The calculator checks a single funding basis at a time. Without an
  // explicit preference, try paid admission if budget has no matches.
  let selection = shortlist(
    draft ? { ...intent, funding: draft.referenceFunding } : intent,
    index,
    programs,
  );
  if (draft && !intent.funding && !selection.results.length) {
    selection = shortlist({ ...intent, funding: "paid" }, index, programs);
    if (selection.results.length) draft.referenceFunding = "paid";
  }
  const { results, needsDvi } = selection;
  const funding = draft?.referenceFunding ?? intent.funding;
  const refinements: NonNullable<Answer["refinements"]> = [];
  if (city || region || university) refinements.push("По всей России");
  if (draft)
    refinements.push(funding === "paid" ? "Только бюджет" : "Только платное");
  else if (intent.funding) refinements.push("Бюджет и платное");
  else if (results.length) refinements.push("Только бюджет");
  const criteria = [
    city || region,
    index.universities.get(university)?.shortName,
    code || term,
    ...topics.map((t) => t.title),
    subjects
      .map((subject) =>
        intent.scores[subject] === undefined
          ? subject
          : subject + " " + intent.scores[subject],
      )
      .join(", "),
    funding === "budget" ? "Бюджет" : funding === "paid" ? "Платное" : "",
    total ? counted(total, ["балл", "балла", "баллов"]) : "",
  ]
    .filter(Boolean)
    .join(" · ");
  if (criteria) paragraphs.push(criteria);
  if (!results.length)
    paragraphs.push(
      showMatch
        ? "Под такие условия не нашёл программ с проверенными показателями. Попробуй другой город или проверь свои предметы в расчёте шансов."
        : "Под эти условия ничего не нашёл. Напиши другое направление или город.",
    );
  else if (total)
    paragraphs.push(
      "Выбрал ближайшие к твоей сумме проходные прошлой кампании по шкале до 300. Для проверки минимумов напиши баллы по каждому предмету.",
    );
  else if (needsDvi)
    paragraphs.push(
      "В подборке есть программы с ДВИ. Для сравнения введи результаты в разделе «Дополнительные испытания» в расчёте шансов.",
    );
  else if (subjects.length)
    paragraphs.push(
      "Подобрал программы по предметам. Отдельно проверь все требования и дополнительные испытания в карточке.",
    );
  else if (!consult && !plus)
    paragraphs.push(
      city || region
        ? "Вот варианты из каталога. Можешь уточнить предметы ЕГЭ."
        : "Вот варианты из каталога. В каком городе хочешь учиться?",
    );
  return { paragraphs, results, offerPlus, showMatch, draft, refinements };
}
