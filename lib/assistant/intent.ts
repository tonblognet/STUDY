import type { searchIndex } from "@/lib/catalog/search";
import type { ListingForm, ListingLevel } from "@/lib/catalog/search-index";
import type { Funding } from "@/lib/admissions/types";
import { topicsIn } from "./interests";
import type { Question } from "./contract";

export type Index = Awaited<ReturnType<typeof searchIndex>>;
const admissionYear = /\b(20\d{2})(?:\s*\/\s*(?:20)?\d{2})?\b/g;
type Topics = ReturnType<typeof topicsIn>;

const exams: [string, string][] = [
  ["Русский язык", "русск[а-я]*(?: язык[а-я]*)?"],
  ["Математика", "(?:профильн[а-я]* )?математик[а-я]*|матеша|матан"],
  ["Информатика", "информатик[а-я]*|инф[ауе]"],
  ["Физика", "физик[а-я]*"],
  ["География", "географи[а-я]*"],
  ["Химия", "хими[а-я]*"],
  ["Биология", "биологи[а-я]*"],
  ["Обществознание", "общество(?:знани[а-я]*)?|общаг[ауе]"],
  ["История", "истори[а-я]*"],
  ["Литература", "литератур[а-я]*"],
  [
    "Иностранный язык",
    "(?:английск|иностранн|немецк|французск|испанск|китайск)[а-я]*(?: язык[а-я]*)?",
  ],
];
const normalize = (text: string) =>
  text
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[^а-яa-z0-9.]+/gu, " ")
    .replace(/\.(?!\d)/g, " ")
    .replace(/\s+/g, " ")
    .trim();

export function mentionedExams(question: string) {
  const text = normalize(question);
  return exams
    .filter(([, pattern]) =>
      new RegExp("(^| )(?:" + pattern + ")(?= |$)", "u").test(text),
    )
    .map(([subject]) => subject);
}

function findLocation(text: string, index: Index) {
  const words =
    " " +
    text
      .replace(
        /(^| )(спб|питер[ае]?|петербург[ае]?)(?= |$)/u,
        "$1санкт петербург",
      )
      .replace(/(^| )мск(?= |$)/u, "$1москва")
      .replace(/московск[а-я]+ област[а-яь]*/u, "московская область") +
    " ";
  const has = (name: string) => words.includes(" " + name + " ");
  const region = index.regions.find(
    ([name]) =>
      /област|край|республик|округ/i.test(name) && has(normalize(name)),
  )?.[0];
  if (region) return { region, city: "" };
  const city = index.cities.find(([name]) => {
    const key = normalize(name);
    return (
      has(key) ||
      has(key.replace(/[аяьй]$/u, "") + "е") ||
      (/[ья]$/u.test(key) && has(key.slice(0, -1) + "и")) ||
      (key.endsWith("ий") && has(key.slice(0, -2) + "ем")) ||
      (key.endsWith("ый") && has(key.slice(0, -2) + "ом"))
    );
  })?.[0];
  return city ? { city, region: "" } : null;
}

function school(text: string, index: Index) {
  if (/бауман/.test(text)) return "bmstu";
  if (/сеченов/.test(text)) return "sechenov";
  if (/(^| )вышк[аеу]( |$)/.test(text)) return "hse";
  if (/(^| )спбгу( |$)/.test(text))
    return [...index.universities].find(([, u]) =>
      /санкт-петербургский государственный университет$/i.test(u.shortName),
    )?.[0];
  for (const [slug, item] of index.universities) {
    if (
      item.shortName.length >= 3 &&
      item.shortName.length <= 30 &&
      (" " + text + " ").includes(" " + normalize(item.shortName) + " ")
    )
      return slug;
  }
}

export function wantsConsultation(input: Question) {
  return (
    input.consult ||
    /профориентац|разбор|подбери мне професси|кем (мне )?стать|мне подходит|сильн[а-я]* сторон|стратеги|консультаци/.test(
      normalize(input.question),
    )
  );
}

export function parseIntent(
  input: Question,
  index: Index,
  suggested: Topics = [],
) {
  let city = "",
    region = "",
    university = "",
    code = "",
    term = "";
  let funding: Funding | "" = "",
    level: ListingLevel | "" = "",
    form: ListingForm | "" = "";
  let total: number | undefined;
  let topics: Topics = [];
  let titleHints: string[] = [];
  const subjects = new Set<string>();
  let scores: Record<string, number> = {};
  let difficulty: Topics = [];
  // Calendar questions describe the timetable, not the applicant's exams.
  // Retain the year for follow-up questions about dates and minimums.
  const question = normalize(input.question);
  const calendarFollowUp =
    /минимум|порог|резерв|пересда|когда|дат[ыау]|расписани|досроч/.test(
      question,
    );
  const messages = [
    ...input.previous.filter(
      (message) =>
        calendarFollowUp ||
        !(
          /егэ|экзамен/.test(normalize(message)) &&
          /когда|дат[ыау]|расписани|пересда|резерв|досроч|минимум|порог/.test(
            normalize(message),
          )
        ),
    ),
    input.question,
  ];
  let year: number | undefined;
  let grade: 9 | 11 | undefined;
  for (const [i, message] of messages.entries()) {
    const text = normalize(
      message.replace(admissionYear, (_, start: string) => {
        year = Number(start);
        return " ";
      }),
    );
    const after = text.match(/после (9|11)(?!\d)/)?.[1];
    if (after) grade = after === "9" ? 9 : 11;
    if (/после (?:любого класса|9 и 11)|все классы/.test(text))
      grade = undefined;
    const location = findLocation(text, index);
    const place = school(text, index);
    if (location || /любо[мй] город|по всей россии|город не важ/.test(text)) {
      city = location?.city ?? "";
      region = location?.region ?? "";
      university = "";
    }
    if (place) university = place;
    if (/бюджет (и|или) платн/.test(text)) funding = "";
    else if (/бюджет|бесплат/.test(text)) funding = "budget";
    else if (/платн|контракт/.test(text)) funding = "paid";
    else if (/любо[ей] финанс|без фильтра/.test(text)) funding = "";
    if (/ординатур/.test(text)) level = "residency";
    else if (/аспира[нт]/.test(text)) level = "postgraduate";
    else if (/магистр/.test(text)) level = "master";
    else if (/базов[а-я]* высш|(?:^| )бво(?: |$)/.test(text)) level = "basic";
    else if (/бакалав/.test(text)) level = "bachelor";
    else if (/специалитет/.test(text)) level = "specialist";
    else if (/колледж|техникум|(?:^| )спо(?: |$)/.test(text)) level = "college";
    if (/очно заоч/.test(text)) form = "part";
    else if (/заочн/.test(text)) form = "distance";
    else if (/очно|очн[ау]/.test(text)) form = "full";
    else if (/онлайн|дистанцион/.test(text)) form = "online";
    const requestedCode = text.match(/\b\d{2}\.\d{2}\.\d{2}\b/)?.[0];
    const examPhrase =
      /(сдаю|сдам|сдавал[аи]?|сдавать|предмет[а-я]*|егэ|сдал[аи]?)( |$)/u.exec(
        text,
      );
    const examNames = exams
      .map(([subject, pattern]) => ({
        subject,
        match: new RegExp(
          "(^| )(?:" + pattern + ")(?= |$)(?: (\\d{1,3})(?= |$))?",
          "u",
        ).exec(text),
      }))
      .filter((entry) => entry.match);
    const multiple =
      examNames.length >= 2 &&
      !/люблю|да[её]тся|нравит|интерес|умею/.test(text);
    const explicit =
      examPhrase || multiple || examNames.some((item) => item.match?.[2]);
    // A replacement exam list supersedes the earlier one. A correction to
    // one score or an explicit addition keeps the other subjects intact.
    const newList =
      explicit &&
      (examNames.length >= 3 ||
        (examNames.length >= 2 &&
          /^(нет|теперь|поправка|ошибся|ошиблась) /.test(text))) &&
      !/(^| )(еще|дополнительно|добавь|также)( |$)/.test(text);
    if (newList && subjects.size) {
      subjects.clear();
      scores = {};
      total = undefined;
    }
    let updatedScores = false;
    for (const { subject, match } of examNames) {
      if (!explicit || !match) continue;
      subjects.add(subject);
      if (match[2] && Number(match[2]) <= 100) {
        scores[subject] = Number(match[2]);
        updatedScores = true;
      }
    }
    // Individual scores take precedence over a total, even in one message.
    // Without an exam marker, accept a number only as the whole reply.
    const points =
      text.match(/^([1-9]\d{2})$/)?.[1] ??
      text.match(/\b([1-9]\d{2}) (?:балл|по егэ)/)?.[1] ??
      text.match(/(?:^| )(?:егэ|сумма|всего|баллы) ([1-9]\d{2})(?= |$)/)?.[1];
    if (updatedScores) total = undefined;
    else if (points && Number(points) > 100) {
      total = Number(points);
      scores = {};
    }
    // Exam names specify constraints, not career choices.
    let interestText = text;
    if (explicit)
      for (const entry of examNames)
        interestText = interestText.replace(entry.match![0], " ");
    const negative = interestText.match(
      /(?:не люблю|не нравится|не умею|сложно дается|трудно дается|плохо дается|не хочу) ([^.,]*?)(?= но | а |$)|[а-я]+ дается (?:плохо|сложно|трудно|с трудом)/,
    )?.[0];
    if (negative) {
      difficulty = topicsIn(negative);
      interestText = interestText.replace(negative, "");
      topics = topics.filter((topic) => !difficulty.includes(topic));
    }
    const local = topicsIn(interestText);
    if (local.some((t) => t.title === "Ветеринария")) {
      const human = local.findIndex((t) => t.title === "Медицина");
      if (human !== -1) local.splice(human, 1);
    }
    const current =
      i === messages.length - 1 && suggested.length
        ? suggested.filter((topic) => !difficulty.includes(topic))
        : local;
    if (requestedCode || current.length) {
      topics = requestedCode ? [] : current;
      titleHints = topics
        .map((topic) => interestText.match(topic.clue)?.[0]?.trim())
        .filter((hint): hint is string => !!hint);
      if (
        /программи|программн[а-я]+ инженер|разработчи|кодить|писать код|создавать игры|делать игры/.test(
          interestText,
        )
      )
        titleHints.push("программ");
      code = requestedCode ?? "";
      term = "";
    } else if (
      !location &&
      !place &&
      !requestedCode &&
      !explicit &&
      !points &&
      !negative &&
      !/бюджет|платн|профориентац|подходит|разбор|професси|кем (мне )?стать|стратеги|сильн|посоветуй|помоги|привет|определиться|любо[мй] город|по всей россии|город не важ|консультаци|магистр|бакалав|специалитет|очн|колледж|ординатур|аспирант/.test(
        text,
      )
    ) {
      const phrase = text
        .split(" ")
        .filter(
          (t) =>
            t.length >= 3 &&
            !/^(?:хочу|куда|пойти|поступ|вуз|университет|подбер|подбир|подбери|программ[уыа]$|найд|мне|можно|где|есть|учить|покаж|направлен)/.test(
              t,
            ),
        )
        .join(" ");
      if (phrase) {
        term = phrase.slice(0, 100);
        code = "";
        topics = [];
        titleHints = [];
      }
    }
  }
  return {
    year,
    grade,
    city,
    region,
    university,
    level,
    form,
    funding,
    code,
    term,
    topics,
    titleHints,
    difficulty,
    subjects: [...subjects],
    scores,
    total,
  };
}
