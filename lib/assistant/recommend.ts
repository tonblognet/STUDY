import { matchProgram } from "@/lib/admissions/matching";
import { isReviewed } from "@/lib/admissions/completeness";
import type { IndexedRow } from "@/lib/catalog/search";
import type { Program } from "@/lib/data";
import type { Answer, Question } from "./contract";
import { parseIntent, wantsConsultation, type Index } from "./intent";
import type { topicsIn } from "./interests";

type Intent = ReturnType<typeof parseIntent>;
type Result = Answer["results"][number];

function scoreFor(program: Program, paid: boolean) {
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
          score.year,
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

function byExam(program: Program, intent: Intent) {
  const requirements = program.examRequirements.filter((r) => r.required);
  if (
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
  if (!Object.keys(intent.scores).length) return true;
  const match = matchProgram(
    program,
    {
      id: "assistant",
      name: "Макс",
      scores: intent.scores,
      individualAchievements: 0,
      updatedAt: "",
    },
    intent.funding || "budget",
  );
  return (
    match.eligibility !== "ineligible" &&
    (Object.keys(intent.scores).length < 3 || match.eligibility === "eligible")
  );
}

function shortlist(intent: Intent, index: Index, programs: Program[]) {
  const bySlug = new Map(programs.map((p) => ["p:" + p.slug, p]));
  const groups = new Set(intent.topics.flatMap((t) => t.groups));
  const terms = intent.term.split(" ").filter(Boolean);
  const candidates: { row: IndexedRow; program?: Program; rank: number }[] = [];
  const paid = intent.funding === "paid";
  for (const row of index.rows) {
    if (
      (intent.city && row.city !== intent.city) ||
      (intent.region && row.region !== intent.region) ||
      (intent.university && row.universitySlug !== intent.university) ||
      (intent.code && row.code !== intent.code) ||
      (groups.size && !groups.has(row.group)) ||
      (terms.length && !terms.every((term) => row.text.includes(term))) ||
      (intent.level
        ? row.level !== intent.level
        : !intent.code &&
          row.level !== "bachelor" &&
          row.level !== "specialist") ||
      (intent.form && !row.forms.includes(intent.form)) ||
      (intent.funding && !row[intent.funding])
    )
      continue;
    const program = bySlug.get(row.id);
    let rank =
      (row.verified ? 8 : row.kind === "program" ? 4 : 0) +
      (row.level === "bachelor" || row.level === "specialist" ? 3 : 0) +
      (row.budget?.places && !paid ? 1 : 0) +
      (intent.titleHints.some((hint) => row.titleText.includes(hint))
        ? 14
        : 0) +
      (intent.topics.some((topic) => topic.clue.test(row.titleText)) ? 5 : 0);
    if (intent.subjects.length || intent.total !== undefined) {
      if (!program || !isReviewed(program) || !byExam(program, intent))
        continue;
      if (intent.total !== undefined) {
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
    candidates.push({ row, program, rank });
  }
  candidates.sort((a, b) => b.rank - a.rank);
  const chosen: Result[] = [];
  const seen = new Set<string>();
  const universities = new Set<string>();
  for (const unique of [true, false]) {
    for (const { row, program } of candidates) {
      if (
        seen.has(row.href) ||
        (unique && universities.has(row.universitySlug))
      )
        continue;
      seen.add(row.href);
      universities.add(row.universitySlug);
      chosen.push(result(row, program, paid));
      if (chosen.length === 4) return chosen;
    }
  }
  return chosen;
}

export function recommend(
  input: Question,
  index: Index,
  programs: Program[],
  plus: boolean,
  modelTopics?: ReturnType<typeof topicsIn>,
): Answer {
  const consult = wantsConsultation(input);
  const intent = parseIntent(input, index, plus ? modelTopics : undefined);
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
    return { paragraphs, results: [], offerPlus, showMatch };
  }
  const results = shortlist(intent, index, programs);
  const criteria = [
    city || region,
    index.universities.get(university)?.shortName,
    code || term,
    ...topics.map((t) => t.title),
    subjects.join(", "),
    intent.funding === "budget"
      ? "Бюджет"
      : intent.funding === "paid"
        ? "Платное"
        : "",
    total ? total + " баллов" : "",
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
  return { paragraphs, results, offerPlus, showMatch };
}
