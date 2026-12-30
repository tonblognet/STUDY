import {
  ranepaLocations,
  ranepaDeadlines,
  ranepaException,
  ranepaSources,
} from "@/lib/admissions/ranepa-2027";
import ranepaEvidence from "@/data-sources/release/2026-12/evidence/2026-12-30-ranepa-dates-2027.json";
import type { Program } from "@/lib/data";
import { gpsMasters } from "@/data-sources/universities/academy-gps/intake-2027";
import type { DirectoryDetails } from "@/lib/directory/model";
import {
  ege2027,
  examDate,
  examDays,
  periods,
  type Period,
} from "@/lib/admissions/ege-2027";
import {
  annualTuition,
  intakeResult,
  publishedExams,
} from "@/lib/admissions/next-intake";
import { formatRoubles } from "@/lib/ui/format";
import {
  budgetTotal,
  collegeGroupCity,
  isInstitutionTotal,
  collegePlanLink,
  matchesCollegeGroup,
  type CollegeFilters,
  collegePlansForYear,
} from "@/lib/colleges/admissions";
import { normalize } from "@/lib/colleges/registry";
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

function matchingFees(
  profile: DirectoryDetails | undefined,
  year: number,
  intent: ReturnType<typeof parseIntent>,
  question: string,
) {
  const stage =
    intent.level &&
    {
      basic: /базовое высшее/i,
      bachelor: /бакалавриат/i,
      master: /магистратура/i,
      postgraduate: /аспирантура/i,
      specialist: /специалитет/i,
      residency: /ординатура/i,
      college: /СПО/,
      other: /другое/i,
    }[intent.level];
  const fees = annualTuition(profile, year).filter(
    (fee) => !stage || stage.test(fee.stage ?? ""),
  );
  const foreign = /английск|иностранн[а-я]* язык|англоязычн/.test(question);
  const russian = /на русском|русскоязычн/.test(question);
  const fbvt = /фбвт/.test(question);
  const online = intent.form === "online" || /пуск/.test(question);
  // An all-programmes rate is evidence for its published level only.
  // A programme code can select that level but never creates a new tariff.
  const stages = new Set(
    fees.filter((f) => f.code === intent.code).map((f) => f.stage),
  );
  return fees.filter((fee) => {
    if (foreign && !/на иностранных языках/i.test(fee.label)) return false;
    if (russian && !/на русском языке/i.test(fee.label)) return false;
    if (online && !/онлайн/i.test(fee.label)) return false;
    if (/пуск/.test(question) && !/«Пуск»/.test(fee.label)) return false;
    if (/вшси/.test(question) && !fee.label.startsWith("ВШСИ")) return false;
    if (fbvt && !fee.label.startsWith("ФБВТ") && !foreign) return false;
    if (!intent.code || fee.code === intent.code) return true;
    return (
      !fee.code &&
      stages.has(fee.stage) &&
      ((fbvt && fee.label.startsWith("ФБВТ")) ||
        (foreign && /все направления|все группы|общий тариф/i.test(fee.label)))
    );
  });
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
  const collegeRequest =
    intent.level === "college" || /^\d{2}\.0[12]\./.test(intent.code);
  if (
    year !== 2027 &&
    (year || !calendar) &&
    !(year === 2026 && collegeRequest)
  )
    return;
  if (
    year === 2027 &&
    !collegeRequest &&
    !intent.university &&
    !intent.city &&
    /(?:^|[^а-я])бгпу(?:[^а-я]|$)/u.test(question)
  )
    return response("universities", [
      "Уточни город или полное название БГПУ, чтобы я проверил условия нужного вуза.",
    ]);
  if (
    year === 2027 &&
    !collegeRequest &&
    intent.university === "ranepa" &&
    !intent.region &&
    (!intent.level ||
      intent.level === "bachelor" ||
      intent.level === "specialist") &&
    (!intent.code || /^[0-9]{2}\.0[35]\./.test(intent.code)) &&
    intent.form !== "online" &&
    intent.ranepaDates
  ) {
    const campus = ranepaLocations.find(
      (row) => row.city === (intent.city || "Москва"),
    );
    if (!campus) return;
    const excluded =
      ranepaException &&
      campus.city === ranepaException.campus &&
      intent.form === "distance";
    const dates = ranepaDeadlines({
      funding: intent.funding,
      additional: intent.ranepaDates === "additional",
    }).filter((row) => !excluded || row.funding !== "budget");
    if (!dates.length && !excluded) return;
    return {
      ...response("universities", [
        "РАНХиГС · общие сроки бакалавриата и специалитета на 2027 год.",
        ...(excluded ? ["В Москве нет заочного приёма на бюджет."] : []),
      ]),
      ...(excluded && {
        references: [
          {
            url: ranepaSources.admissions.sourceUrl,
            label: "Формы обучения РАНХиГС · 2027",
          },
        ],
      }),
      results: dates.map((row) => {
        const late =
          intent.ranepaDates === "late" &&
          ranepaEvidence.deadlines.find(
            (d) =>
              d.year === year &&
              d.status === "verified" &&
              !d.conditional &&
              d.funding === row.funding,
          );
        const label =
          late && late.additionalOrder
            ? "Дополнительный этап зачисления. " +
              (late.additionalConsent
                ? `Согласие до ${late.consentCloseTime} мск ${examDate(late.additionalConsent)}.`
                : `Заключение договора до ${examDate(late.additionalContract!)}.`) +
              ` Приказ ${examDate(late.additionalOrder)}.`
            : row.documents + " " + row.enrollment;
        return {
          university: "РАНХиГС",
          city: campus.city,
          title: row.title,
          href: "/universities/" + campus.universitySlug + "#admission-2027",
          facts: [
            {
              label,
              url: ranepaSources.dates.sourceUrl,
            },
          ],
        };
      }),
    };
  }
  const subjects = mentionedExams(question);
  if (calendar && year !== 2026) {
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
    !collegeRequest &&
    year === 2027 &&
    intent.university &&
    (!intent.form || intent.form === "online") &&
    !intent.region &&
    intent.funding !== "budget" &&
    /стоим|цен[аыу]|стоит|тариф/.test(question)
  ) {
    const school = index.universities.get(intent.university);
    const profile = directoryDetails?.find(
      (p) => p.universitySlug === intent.university,
    );
    const rates = matchingFees(profile, year, intent, question);
    if (
      rates.length &&
      school &&
      (!intent.city || intent.city === school.city)
    ) {
      return {
        ...response("universities", [
          `${school.shortName} · Тарифы на 2027/28 учебный год. Число мест проверяется отдельно.`,
          ...(rates.length > 4
            ? [
                `Первые 4 из ${rates.length}. Укажи код направления для поиска тарифа.`,
              ]
            : []),
        ]),
        results: rates.slice(0, 4).map((fee) => ({
          title: [fee.code, fee.label].filter(Boolean).join(" · "),
          university: [school.shortName, fee.stage].filter(Boolean).join(" · "),
          city: school.city,
          href: "/universities/" + intent.university + "#admission-results",
          facts: [
            {
              label: formatRoubles(fee.value) + " за год · 2027",
              url: fee.source.url,
            },
          ],
        })),
      };
    }
  }
  if (
    !collegeRequest &&
    (intent.university === "mdab" ||
      /мдаб|академи[а-я]* [«"]?благодать/.test(question))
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
  if (collegeRequest) {
    const campaignYear = year ?? 2027;
    const grade = intent.grade;
    const filters: CollegeFilters = {
      grade,
      code: intent.code || undefined,
      form: intent.form && intent.form !== "online" ? intent.form : undefined,
      funding: intent.funding || undefined,
    };
    const results: Answer["results"] = [];
    for (const { college, plan } of collegePlansForYear(campaignYear)) {
      if (intent.region && intent.region !== college.region) continue;
      if (intent.city && isInstitutionTotal(plan)) continue;
      const selected = plan.groups.filter(
        (group) =>
          (!intent.city ||
            normalize(collegeGroupCity(college, group.campus) ?? "") ===
              normalize(intent.city)) &&
          intent.form !== "online" &&
          matchesCollegeGroup(group, filters) &&
          (!intent.topics.length ||
            intent.topics.some((topic) =>
              topic.groups.includes(group.code.slice(0, 2)),
            )),
      );
      if (!selected.length) continue;
      const paid = intent.funding === "paid";
      const count = paid
        ? selected.reduce((sum, group) => sum + group.nonBudgetPlaces!, 0)
        : budgetTotal(selected);
      const label = paid
        ? plan.nonBudgetKind === "contract"
          ? "Платных мест"
          : "Внебюджетных мест"
        : "Мест на бюджете";
      results.push({
        title: college.name,
        href: collegePlanLink(college.slug, campaignYear, {
          ...filters,
          city: intent.city || undefined,
        }),
        university: grade ? "После " + grade + " класса" : "СПО",
        city:
          college.slug === "college-110820"
            ? "Москва и Московская область"
            : intent.city ||
              (isInstitutionTotal(plan) || selected.some((g) => g.campus)
                ? college.region
                : (college.city ?? college.region)),
        facts: [
          {
            label:
              count === null ||
              (plan.additionalSources?.length &&
                !isInstitutionTotal(plan) &&
                college.slug !== "college-111197")
                ? "План приёма " + campaignYear
                : label +
                  " по проверенным группам · " +
                  count +
                  " · " +
                  campaignYear,
            url: plan.source.url,
          },
        ],
      });
      if (results.length === 4) break;
    }
    return {
      collegeYear: campaignYear === 2026 ? 2026 : 2027,
      ...response("colleges", [
        results.length
          ? `Планы приёма в колледжи на ${campaignYear} год по опубликованным группам.`
          : `Для такого запроса пока нет подтверждённого плана СПО на ${campaignYear} год.`,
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
  if (
    (intent.level === "master" ||
      (!intent.level && /^\d{2}\.04\./.test(intent.code))) &&
    (!intent.university || intent.university === "academy-gps") &&
    (!intent.form || intent.form === "distance") &&
    (!intent.city || intent.city === "Москва") &&
    !intent.region &&
    intent.funding !== "budget" &&
    !intent.subjects.length &&
    !intent.total &&
    !/егэ|стоим|тариф|стоит|цен[ыау]/.test(question)
  ) {
    const matches = gpsMasters(programs).filter(
      (row) =>
        (!intent.code || intent.code === row.code) &&
        (!intent.topics.length ||
          intent.topics.some((t) => t.groups.includes(row.code.slice(0, 2)))) &&
        (!intent.term ||
          institution ||
          intent.term
            .split(" ")
            .every((term) =>
              (row.label + " " + row.profile + " Академия ГПС МЧС")
                .toLowerCase()
                .includes(term),
            )),
    );
    if (matches.length)
      return {
        ...response("universities", [
          "Заочная магистратура для поступающих с высшим образованием. Срок обучения 2,5 года.",
        ]),
        results: matches.map((row) => ({
          university: "Академия ГПС МЧС",
          city: "Москва",
          title: row.code + " · " + row.profile,
          href: "/universities/" + row.universitySlug,
          facts: [
            {
              label:
                "Платное · документы с " +
                examDate(row.applicationsOpen) +
                " по " +
                examDate(row.applicationsClose) +
                " 2027",
              url: row.source.url,
            },
            {
              label: row.exam + " · до " + row.maximum + " баллов · 2027",
              url: row.source.url,
            },
          ],
        })),
      };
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
    if (!intake || intake.year !== 2027 || intake.places === 0) continue;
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
