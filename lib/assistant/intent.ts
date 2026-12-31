import type { searchIndex } from "@/lib/catalog/search";
import type { ListingForm, ListingLevel } from "@/lib/catalog/search-index";
import type { Funding } from "@/lib/admissions/types";
import { collegePlanCities } from "@/lib/colleges/admissions";
import { collegeDirectoryEntries } from "@/lib/colleges/registry";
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

const collegeRegions = [
  ...new Set(collegeDirectoryEntries.map((entry) => entry.region)),
];
// Prefer the spelling used by the published plan, including ё. A town can
// also be listed with a settlement prefix in the monitoring directory.
const collegeCities = [
  ...new Set([
    ...collegePlanCities,
    ...collegeDirectoryEntries.flatMap((entry) =>
      entry.city ? [entry.city] : [],
    ),
  ]),
]
  .map((name) => ({
    name,
    key: normalize(name.replace(/^(?:пгт|пос|рп|п|с|г)\.\s*/iu, "")),
  }))
  .sort((a, b) => b.key.length - a.key.length);

function findLocation(text: string, index: Index, college: boolean) {
  const words =
    " " +
    text
      .replace(
        /(^| )(спб|питер[ае]?|петербург[ае]?)(?= |$)/u,
        "$1санкт петербург",
      )
      .replace(/(^| )мск(?= |$)/u, "$1москва")
      .replace(/(^| )нижнем новгороде(?= |$)/u, "$1нижний новгород")
      .replace(/(^| )великом новгороде(?= |$)/u, "$1великий новгород")
      .replace(/(^| )ростове на дону(?= |$)/u, "$1ростов на дону")
      .replace(/(^| )камне на оби(?= |$)/u, "$1камень на оби")
      .replace(/(^| )красных баках(?= |$)/u, "$1красные баки")
      .replace(/([а-я]+)ой области(?= |$)/u, "$1ая область")
      .replace(/([а-я]+)ом крае(?= |$)/u, "$1ий край")
      .replace(/(^| )подмосковь[еяю](?= |$)/u, "$1московская область")
      .replace(
        /(^| )московск(?:ая|ой|ую) област(?:ь|и|ью)(?= |$)/u,
        "$1московская область",
      ) +
    " ";
  const isRegion = (name: string) =>
    /област|край|республик|округ/i.test(name) &&
    words.includes(" " + normalize(name) + " ");
  const region =
    (college && collegeRegions.find(isRegion)) ||
    index.regions.find(([name]) => isRegion(name))?.[0];
  if (region && !college) return { region, city: "" };
  const cityWords = region
    ? words.replace(" " + normalize(region) + " ", " ")
    : words;
  const has = (name: string) => cityWords.includes(" " + name + " ");
  const isCity = (key: string) => {
    return (
      has(key) ||
      has(key.replace(/[аяьйо]$/u, "") + "е") ||
      (/[ья]$/u.test(key) && has(key.slice(0, -1) + "и")) ||
      (/[иы]$/u.test(key) && has(key.slice(0, -1) + "ах")) ||
      (key.endsWith("ский") && has(key.slice(0, -2) + "ом")) ||
      (key.endsWith("ий") && has(key.slice(0, -2) + "ем")) ||
      (key.endsWith("ый") && has(key.slice(0, -2) + "ом"))
    );
  };
  const city =
    (college && collegeCities.find(({ key }) => isCity(key))?.name) ||
    index.cities.find(([name]) => isCity(normalize(name)))?.[0];
  return city || region ? { city: city || "", region: region || "" } : null;
}

function school(text: string, index: Index) {
  if (/академи[а-я]* гпс|агпс мчс/.test(text)) return "academy-gps";
  if (/(^| )ранхигс( |$)/u.test(text)) return "ranepa";
  if (
    /калининградск[а-я]* институт[а-я]* управления/u.test(text) ||
    (/(^| )киу( |$)/u.test(text) && /калининград/u.test(text))
  )
    return "russia-2064";
  if (
    /благовещенск[а-я]* государственн[а-я]* педагогическ[а-я]* университет/u.test(
      text,
    ) ||
    (/(^| )бгпу( |$)/u.test(text) && /благовещенск/u.test(text))
  )
    return "russia-21";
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

function requestedLevel(text: string): ListingLevel | "" {
  if (/ординатур/.test(text)) return "residency";
  if (/аспира[нт]/.test(text)) return "postgraduate";
  if (/магистр/.test(text)) return "master";
  if (/базов[а-я]* высш|(?:^| )бво(?: |$)/.test(text)) return "basic";
  if (/бакалав/.test(text)) return "bachelor";
  if (/специалитет/.test(text)) return "specialist";
  if (/колледж|техникум|(?:^| )спо(?: |$)/.test(text)) return "college";
  return "";
}

// Keep short refinements together. A switch between college and university
// starts a new search, including its own year, location and exam choices.
function currentSearch(messages: string[], index: Index) {
  let start = 0;
  let college: boolean | undefined;
  let level: ListingLevel | "" = "";
  const parsed = messages.map((message, i) => {
    let year: number | undefined;
    const text = normalize(
      message.replace(admissionYear, (_, start: string) => {
        year = Number(start);
        return " ";
      }),
    );
    const code = text.match(/\b\d{2}\.\d{2}\.\d{2}\b/)?.[0];
    const place = school(text, index);
    const requested = requestedLevel(text);
    const next = requested
      ? requested === "college"
      : code
        ? /^\d{2}\.0[12]\./.test(code)
        : place || /(?:^| )вуз[а-я]*(?: |$)/.test(text)
          ? false
          : undefined;
    if (next !== undefined) {
      if (
        (college !== undefined && college !== next) ||
        (level && requested && level !== requested)
      ) {
        start = i;
        level = "";
      }
      college = next;
      if (requested) level = requested;
    }
    return { text, year, code, place, requested };
  });
  return { messages: parsed.slice(start), college: college === true };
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
  const { messages, college } = currentSearch(
    [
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
    ],
    index,
  );
  let year: number | undefined;
  let grade: 9 | 11 | undefined;
  let ranepaDates: "" | "main" | "additional" | "late" = "";
  for (const [i, message] of messages.entries()) {
    const { text, place, code: requestedCode } = message;
    year = message.year ?? year;
    const after = text.match(/после (9|11)(?!\d)/)?.[1];
    if (after) grade = after === "9" ? 9 : 11;
    if (/после (?:любого класса|9 и 11)|все классы/.test(text))
      grade = undefined;
    const location = findLocation(text, index, college);
    // Keep a branch or funding refinement tied to the same deadline question.
    const refineDates: boolean =
      ranepaDates !== "" &&
      !place &&
      !/цен|стоим|балл|мест|егэ|экзамен|профил|программ|направлен|вуз|специальност/.test(
        text,
      ) &&
      (/^(?:а )?(?:на |по )?(?:платн|контракт|договор|бюджет|бесплат|заочно|очно|допнабор)[а-я ]*$/.test(
        text,
      ) ||
        (!!location?.city && /^(?:а )?(?:в |во )?[а-я ]+$/.test(text)));
    if (location || /любо[мй] город|по всей россии|город не важ/.test(text)) {
      city = location?.city ?? "";
      region = location?.region ?? "";
      if (!refineDates) university = "";
    }
    if (place) university = place;
    if (university !== "ranepa") ranepaDates = "";
    else if (/дополнительн[а-я]* этап/.test(text)) ranepaDates = "late";
    else if (/допнабор|дополнительн[а-я]* прием/.test(text))
      ranepaDates = "additional";
    else if (/срок|документ|заявлен|зачислен|когда пода/.test(text))
      ranepaDates = "main";
    else if (!refineDates) ranepaDates = "";
    if (/бюджет (и|или) (платн|договор|контракт)/.test(text)) funding = "";
    else if (/бюджет|бесплат/.test(text)) funding = "budget";
    else if (/платн|контракт|договор/.test(text)) funding = "paid";
    else if (/любо[ей] финанс|без фильтра/.test(text)) funding = "";
    if (message.requested) level = message.requested;
    if (/очно заоч/.test(text)) form = "part";
    else if (/заочн/.test(text)) form = "distance";
    else if (/очно|очн[ау]/.test(text)) form = "full";
    else if (/онлайн|дистанцион/.test(text)) form = "online";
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
      !after &&
      !/все классы|после любого класса/.test(text) &&
      !place &&
      !requestedCode &&
      !explicit &&
      !points &&
      !negative &&
      !(message.year && /^(?:а )?(?:в )?(?:год[уа]?|г)$/.test(text)) &&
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
    ranepaDates,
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
