import type { Program } from "@/lib/data";
import type { DirectoryDetails } from "@/lib/directory/model";
import {
  ege2027,
  examDate,
  examDays,
  periods,
  type Period,
} from "@/lib/admissions/ege-2027";
import { intakeResult, publishedExams } from "@/lib/admissions/next-intake";
import { budgetTotal, collegePlansForYear } from "@/lib/colleges/admissions";
import { mentionedExams, type Index, type parseIntent } from "./intent";
import type { Answer, Question } from "./contract";

function response(
  campaign: NonNullable<Answer["campaign"]>,
  paragraphs: string[],
  documents: (keyof typeof ege2027.sources)[] = [],
): Answer {
  return {
    campaign,
    paragraphs,
    results: [],
    offerPlus: false,
    showMatch: false,
    references: documents.map((key) => {
      const source = ege2027.sources[key];
      return { url: source.url, label: source.title + " · " + source.order };
    }),
  };
}

function requestedPeriod(text: string): Period {
  const reserve = text.includes("резерв");
  if (/сентябр|осенью/.test(text)) return reserve ? "autumnReserve" : "autumn";
  if (/досроч|апрел|марте/.test(text))
    return reserve ? "earlyReserve" : "early";
  if (/прошлых лет|прошлого года|впл/.test(text)) return "reserve";
  if (/пересда|июл/.test(text)) return "retake";
  return reserve ? "reserve" : "main";
}

export function admissionAnswer(
  input: Question,
  intent: ReturnType<typeof parseIntent>,
  index: Index,
  programs: Program[],
  directoryDetails?: DirectoryDetails[],
): Answer | undefined {
  const { year } = intent;
  const question = input.question.toLowerCase().replaceAll("ё", "е");
  const institution =
    /документ|заявлен|вступительн|вуз[а-я]* (?:проводит|принимает)|внутренн|испытани/.test(
      question,
    );
  const calendar =
    !institution &&
    ((/когда|расписани|дат[ыау]|прошлых лет|сентябр|апрел/.test(question) &&
      /егэ|экзамен/.test(question)) ||
      /пересда|резервн|досрочн/.test(question));
  if (year && year > 2027)
    return {
      paragraphs: [`Условия приёма ${year} года ещё не проверены.`],
      results: [],
      offerPlus: false,
      showMatch: false,
    };
  if (year !== 2027 && (year || !calendar)) return;
  const subjects = mentionedExams(question);
  if (calendar) {
    const period = requestedPeriod(question);
    const dates = examDays(period);
    const lines: string[] = [];
    if (!subjects.length) {
      lines.push(dates.map(([iso]) => examDate(iso)).join(", ") + ".");
    } else
      for (const exam of ege2027.exams) {
        if (!subjects.includes(exam.subject)) continue;
        if (
          exam.subject === "Математика" &&
          ((/базов/.test(question) && exam.part !== "базовая") ||
            (/профил/.test(question) && exam.part !== "профильная"))
        )
          continue;
        if (
          exam.subject === "Иностранный язык" &&
          ((/устн/.test(question) && exam.part !== "устная часть") ||
            (/письменн/.test(question) && exam.part !== "письменная часть"))
        )
          continue;
        const days = dates
          .filter(([, exams]) => exams.includes(exam))
          .map(([iso]) => examDate(iso));
        if (days.length)
          lines.push(
            [exam.subject, exam.part].filter(Boolean).join(", ") +
              " — " +
              days.join(" или ") +
              ".",
          );
      }
    if (!lines.length)
      lines.push("В этом периоде для выбранного предмета экзамен не назначен.");
    return {
      ...response(
        "calendar",
        [
          "ЕГЭ 2027 · " +
            periods[period] +
            ". Начало в " +
            ege2027.startLocal +
            " по местному времени.",
          ...lines,
        ],
        ["calendar"],
      ),
      calendarPeriod: period,
    };
  }
  if (
    intent.university === "mdab" ||
    /мдаб|академи[а-я]* [«"]?благодать/.test(question)
  ) {
    const profile = directoryDetails?.find(
      (row) => row.universitySlug === "mdab",
    );
    const dates = profile?.intakeDates;
    const exams = publishedExams(profile);
    if (!dates || !exams.length)
      return response("universities", [
        "Условия академии «Благодать» на 2027 год пока не подтверждены в каталоге.",
      ]);
    return {
      ...response("universities", [
        dates.program + " · " + dates.form + " форма · 2027.",
        "Документы с " +
          examDate(dates.open) +
          " по " +
          examDate(dates.close) +
          ". Испытания с " +
          examDate(dates.examsFrom) +
          " по " +
          examDate(dates.examsTo) +
          ", резерв " +
          examDate(dates.reserve) +
          ".",
        ...exams.map((fact) => fact.label + " — от " + fact.value + "."),
      ]),
      references: [{ url: dates.sourceUrl, label: "Правила 2027 · с. 4, 9" }],
    };
  }
  if (intent.level === "college" || /^\d{2}\.0[12]\./.test(intent.code)) {
    const grade = intent.grade;
    const form = {
      full: "Очная",
      part: "Очно-заочная",
      distance: "Заочная",
      online: "Онлайн",
    }[intent.form || "full"];
    const results: Answer["results"] = [];
    for (const { college, plan } of collegePlansForYear(2027)) {
      if (
        (intent.city && intent.city !== college.city) ||
        (intent.region && intent.region !== college.region)
      )
        continue;
      const selected = plan.groups.filter(
        (group) =>
          (!grade || group.afterGrade === grade) &&
          (!intent.form || group.form === form) &&
          (!intent.code || group.code === intent.code) &&
          (!intent.topics.length ||
            intent.topics.some((topic) =>
              topic.groups.includes(group.code.slice(0, 2)),
            )) &&
          (!intent.funding ||
            (intent.funding === "paid"
              ? (group.nonBudgetPlaces ?? 0) > 0
              : (group.budgetPlaces ?? 0) > 0)),
      );
      if (!selected.length) continue;
      const count = budgetTotal(selected);
      results.push({
        title: college.name,
        href:
          "/colleges/" +
          college.slug +
          "?year=2027" +
          (grade ? "&grade=" + grade : "") +
          "#admissions",
        university: grade ? "После " + grade + " класса" : "СПО",
        city: college.city ?? college.region,
        facts: [
          {
            label:
              count === null || intent.funding === "paid"
                ? "План приёма 2027"
                : "Мест на бюджете по проверенным группам · " +
                  count +
                  " · 2027",
            url: plan.source.url,
          },
        ],
      });
      if (results.length === 4) break;
    }
    return {
      ...response("colleges", [
        results.length
          ? "Планы приёма в колледжи на 2027 год по опубликованным группам."
          : "Для такого запроса пока нет подтверждённого плана СПО на 2027 год.",
      ]),
      results,
    };
  }
  if (/миним|порог/.test(question) && !intent.university && !intent.code) {
    const labels = subjects.flatMap((subject) => {
      const data = ege2027.minimums[subject as keyof typeof ege2027.minimums];
      if (!data || (subject === "Математика" && /базов/.test(question)))
        return [];
      return [
        (subject === "Математика" ? "Профильная математика" : subject) +
          " — " +
          data.science +
          " для вузов Минобрнауки, " +
          data.education +
          " для вузов Минпросвещения.",
      ];
    });
    return response(
      "minimums",
      [
        "Минимумы ЕГЭ 2027 зависят от ведомства. Вуз может поднять порог для своей программы.",
        ...labels,
      ],
      ["science", "education"],
    );
  }
  // Old search rows can carry last year's prices and places. Match only
  // separately verified groups for the requested campaign.
  const groups = new Set(intent.topics.flatMap((topic) => topic.groups));
  const rows = new Map(
    index.rows
      .filter((row) => row.kind === "program")
      .map((row) => [row.id, row]),
  );
  const results: Answer["results"] = [];
  const funding = new Set<"budget" | "paid">();
  for (const program of programs) {
    const intake = program.nextIntake;
    if (!intake || intake.year !== 2027) continue;
    const row = rows.get("p:" + program.slug);
    if (
      !row ||
      (intent.university && program.universitySlug !== intent.university) ||
      (intent.code && program.code !== intent.code) ||
      (intent.city && row.city !== intent.city) ||
      (intent.region && row.region !== intent.region) ||
      (intent.form && !row.forms.includes(intent.form)) ||
      (intent.level && row.level !== intent.level) ||
      (intent.funding && intake.funding !== intent.funding) ||
      (groups.size && !groups.has(row.group)) ||
      (!institution &&
        intent.term &&
        !intent.term.split(" ").every((term) => row.text.includes(term)))
    )
      continue;
    const criteria = intake.requirements;
    if (
      intent.subjects.length >= criteria.length
        ? !criteria.every((group) =>
            group.some((exam) => intent.subjects.includes(exam.subject)),
          )
        : !intent.subjects.every((subject) =>
            criteria.some((group) =>
              group.some((exam) => exam.subject === subject),
            ),
          )
    )
      continue;
    const selected = criteria.map((group) => {
      const chosen = group.filter((exam) =>
        intent.subjects.includes(exam.subject),
      );
      return chosen.length ? chosen : group;
    });
    if (intakeResult(selected, intent.scores).below.length) continue;
    funding.add(intake.funding);
    results.push({
      title: program.title + " · " + program.form,
      href: "/programs/" + program.slug + "#next-intake",
      university: row.universityName,
      city: row.city,
      facts: [
        {
          label:
            (intake.funding === "paid" ? "Платное" : "Бюджет") +
            " · по ЕГЭ до " +
            examDate(intake.applicationsClose) +
            " 2027",
          url: intake.source.url,
        },
      ],
    });
    if (results.length === 4) break;
  }
  const paragraphs = results.length
    ? [
        "Нашёл условия приёма 2027. Открой программу, чтобы проверить минимумы по каждому предмету.",
      ]
    : [
        "По этому запросу в каталоге пока нет подходящих программ с подтверждёнными условиями 2027 года. Можешь посмотреть расписание ЕГЭ и опубликованные правила вузов.",
      ];
  const [basis] = funding;
  const draft: Answer["draft"] =
    funding.size === 1 && intent.subjects.length
      ? {
          year: 2027,
          referenceFunding: basis,
          exams: Object.fromEntries(
            intent.subjects.map((subject) => [
              subject,
              intent.scores[subject] ?? null,
            ]),
          ),
        }
      : undefined;
  return {
    ...response("universities", paragraphs),
    results,
    showMatch: !!draft,
    draft,
  };
}
