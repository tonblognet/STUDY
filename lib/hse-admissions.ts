import snapshot from "@/data-sources/release/2026-12/evidence/2026-11-16-hse-full-admissions.json";
import review from "@/data-sources/universities/hse/review-2026-12-09.json";
import followup from "@/data-sources/universities/hse/review-2026-12-29.json";
import scales from "@/data-sources/universities/hse/exam-scales-2025.json";
import type { Program } from "@/lib/data";
import type {
  DataStatus,
  HistoricalPoint,
  SourceKind,
  SourcedValue,
} from "@/lib/admissions/types";

type Source = {
  url: string;
  kind: string;
  retrievedAt: string;
  sha256: string;
};
const sources: Record<string, Source> = snapshot.sources;

const reviewed = new Map([
  ...review.verified.map((slug) => [slug, review.checkedAt] as const),
  ...Object.keys(followup.verified).map(
    (slug) => [slug, followup.checkedAt] as const,
  ),
]);

const scaleReviews = new Map(Object.entries(scales.verified));

function priorScale(row: (typeof snapshot.programs)[number]) {
  const prior = scaleReviews.get(row.slug);
  if (
    !prior ||
    scales.year !== snapshot.year - 1 ||
    prior.campus !== row.campus ||
    prior.title !== row.title ||
    prior.form !== row.form ||
    prior.codes.join("/") !== row.codes.join("/")
  )
    return null;
  const current = [
    ...row.exams.map((exam) => exam.subjects.join(" / ")),
    ...row.additionalExams.map((exam) => exam.title),
  ];
  // Keep the alternatives together. A revised choice invalidates the comparison
  // even when the annual totals happen to have the same maximum.
  if (current.sort().join("|") !== [...prior.exams].sort().join("|"))
    return null;
  return {
    examScale: prior.exams.length * scales.maximumPerExam,
    note: `Состав испытаний за 2025 год проверен по приложению к правилам приёма, с. ${prior.pages.join("–")}, программа № ${prior.row}. Шкала по п. 41 приказа Минобрнауки России № 821.`,
  };
}

function fact<T>(
  value: T | null,
  sourceId: string,
  section: string,
  options: { year?: number; status?: DataStatus; note?: string } = {},
): SourcedValue<T> {
  const source = sources[sourceId];
  return {
    value,
    year: options.year ?? snapshot.year,
    status: options.status ?? (value === null ? "pending_review" : "verified"),
    sourceKind: source.kind as SourceKind,
    sourceUrl: source.url,
    sourceName: "НИУ ВШЭ",
    sourceSection: section,
    retrievedAt: source.retrievedAt,
    checkedAt: snapshot.checkedAt,
    checkedBy: "Редакция Поступай",
    note: options.note,
  };
}

type ProgramInput = Omit<
  Program,
  "university" | "universityShort" | "previousScores" | "verified" | "updatedAt"
>;

export const hseProgramInputs: ProgramInput[] = snapshot.programs.map((row) => {
  const checkedAt = reviewed.get(row.slug);
  const prior = priorScale(row);
  const examScale =
    (row.exams.length + row.additionalExams.length) *
    followup.rules.maximumPerExam;
  const history = (funding: "budget" | "paid"): HistoricalPoint[] =>
    row.history.map((point) => {
      const result = point[funding];
      const historical = fact(result.value, point.source, result.locator, {
        year: point.year,
        status: result.status as DataStatus,
        note: result.note,
      });
      if (
        !checkedAt ||
        historical.status !== "verified" ||
        historical.value === null
      )
        return historical;
      if (point.year === scales.year && prior)
        return {
          ...historical,
          examScale: prior.examScale,
          note: `${result.note} ${prior.note}`,
        };
      if (point.year !== followup.year) return historical;
      return {
        ...historical,
        examScale,
        note: `${result.note} Шкала испытаний рассчитана по их составу и п. 2.29 правил приёма 2026 года.`,
      };
    });
  const passingHistory = history("budget");
  const paidPassingHistory = history("paid");
  const previous: HistoricalPoint =
    passingHistory.find((point) => point.year === snapshot.year - 1) ??
    fact<number>(null, row.placesSource, row.placesLocator, {
      year: snapshot.year - 1,
      status: "not_published",
      note: "Подтверждённый проходной для этой конкурсной группы уточняется.",
    });
  const placesNote = "План бюджетных мест включает места в пределах квот.";
  const paidOnly = passingHistory.find(
    (point) =>
      point.year === snapshot.year &&
      point.status === "not_applicable" &&
      point.note ===
        "В итоговой сводке программа прямо обозначена полностью платной.",
  );
  const budget =
    row.budget === null && paidOnly
      ? paidOnly
      : fact(row.budget, row.placesSource, row.placesLocator, {
          note: placesNote,
        });
  const paid = fact(row.paid, row.placesSource, row.placesLocator, {
    note: "Основной договор. Отдельные места для иностранных граждан учтены в источнике отдельно.",
  });
  const tuition = fact(row.tuition, row.tuitionSource, row.tuitionLocator, {
    note: row.tuitionNote,
  });
  const additionalExams = row.additionalExams.map((exam, index) => ({
    id: `${row.slug}-additional-${index + 1}`,
    title: fact(exam.title, row.examsSource, exam.locator),
    minimum: fact(exam.minimum, row.examsSource, exam.locator),
    maximum: fact(
      100,
      snapshot.rulesSource,
      "Правила приёма 2026, пункт 2.29, стр. 16",
    ),
  }));
  const hasAdditional = additionalExams.length > 0;
  const examLocator = [
    ...row.exams.map((exam) => exam.locator),
    ...row.additionalExams.map((exam) => exam.locator),
  ].join("; ");
  const dviTitle = hasAdditional
    ? additionalExams.map((exam) => exam.title.value).join(", ")
    : null;
  const notApplicable = { status: "not_applicable" as const };
  const conditions = row.higherEducationExams.map((exam) =>
    fact(
      `На базе высшего образования. ${exam.title}. Минимум по строке источника — ${exam.minimum}.`,
      row.examsSource,
      exam.locator,
    ),
  );
  if (row.form === "Очно-заочная") {
    conditions.unshift(
      fact(
        "Отдельный маршрут для поступающих на базе профессионального или высшего образования. Требования к предыдущему образованию указаны в официальной таблице испытаний.",
        row.examsSource,
        examLocator,
      ),
    );
  }
  return {
    id: row.id,
    slug: row.slug,
    universitySlug: "hse",
    code: row.codes.join(" / "),
    title: row.title,
    level: row.level as Program["level"],
    form: row.form as Program["form"],
    duration: row.duration ?? "Срок уточняется",
    durationValue: fact(row.duration, row.identitySource, row.identityLocator),
    faculty: row.faculty,
    facultyValue: fact(row.faculty, row.facultySource, row.facultyLocator),
    campus: row.campusName,
    language: row.language,
    subjects: row.exams.map((exam) => exam.subjects.join(" / ")),
    examRequirements: row.exams.map((exam, index) => ({
      id: `${row.slug}-exam-${index + 1}`,
      label: `Испытание ${index + 1}`,
      subjects: exam.subjects,
      minimum: fact(exam.minima[0], row.examsSource, exam.locator),
      ...(row.paid !== null && row.paid > 0 && snapshot.year === followup.year
        ? {
            paidSubjectMinimums: Object.fromEntries(
              exam.subjects.map((subject, subjectIndex) => [
                subject,
                fact(exam.minima[subjectIndex], row.examsSource, exam.locator, {
                  note: `${followup.rules.minimums} ${followup.rules.locator}. ${sources[followup.rules.source].url}`,
                }),
              ]),
            ),
          }
        : {}),
      ...(new Set(exam.minima).size > 1
        ? {
            subjectMinimums: Object.fromEntries(
              exam.subjects.map((subject, subjectIndex) => [
                subject,
                fact(exam.minima[subjectIndex], row.examsSource, exam.locator),
              ]),
            ),
          }
        : {}),
      required: true,
    })),
    admissionConditions: conditions,
    passingScore: previous.value,
    passingScoreValue: previous,
    passingScoreExamScale: previous.examScale ?? null,
    passingHistory,
    paidPassingHistory,
    placesHistory: [budget],
    tuitionHistory: [tuition],
    competitionHistory: [],
    minScore: null,
    budgetPlaces: budget.value,
    budgetPlacesValue: budget,
    paidPlaces: paid.value,
    paidPlacesValue: paid,
    tuition: tuition.value,
    tuitionValue: tuition,
    dvi: dviTitle,
    dviValue: fact(
      dviTitle,
      row.examsSource,
      examLocator,
      hasAdditional ? {} : notApplicable,
    ),
    dviMax: fact<number>(
      additionalExams.length === 1 ? 100 : null,
      snapshot.rulesSource,
      "Правила приёма 2026, пункт 2.29",
      hasAdditional ? {} : notApplicable,
    ),
    additionalExams: hasAdditional ? additionalExams : undefined,
    individualAchievementsMax: fact<number>(
      row.achievementLimit,
      row.achievementSource,
      row.achievementLocator,
    ),
    quotas: {
      special: fact(row.special, row.placesSource, row.placesLocator),
      separate: fact(row.separate, row.placesSource, row.placesLocator),
      target: fact(row.target, row.placesSource, row.placesLocator),
      general: fact<number>(null, row.placesSource, row.placesLocator, {
        note: "Точный план мест общего конкурса проверяется отдельно. КЦП включает квоты.",
      }),
    },
    hostel: fact<boolean>(null, row.placesSource, row.placesLocator, {
      note: "Право заселения и наличие мест зависят от категории поступающего.",
    }),
    militaryCenter: fact<boolean>(null, row.placesSource, row.placesLocator, {
      note: "Доступность ВУЦ для конкретной программы проверяется отдельно.",
    }),
    sourceUrl: sources[row.examsSource].url,
    admissionsUrl: row.programUrl ?? sources[row.examsSource].url,
    trust: {
      dataYear: snapshot.year,
      status: reviewed.has(row.slug) ? "verified" : "pending_review",
      completeness: 0,
      checkedAt: checkedAt ?? snapshot.checkedAt,
      checkedBy: "Редакция Поступай",
      sourceName: "НИУ ВШЭ",
      sourceDocumentTitle: "План мест и вступительные испытания 2026",
      sourceSection: `${row.campusName}, ${row.codes.join(" / ")}, ${row.title}`,
      note: checkedAt
        ? "Места, квоты, испытания и минимальные баллы сверены с документами приёмной комиссии. Стоимость и результаты приёма проверены при наличии."
        : "Данные приёма сверены по отдельным источникам. Общий конкурс, условия заселения и доступность ВУЦ требуют проверки.",
    },
    tags: [row.campusName, ...(row.online ? ["Онлайн"] : [])],
  };
});

export type HseMasterTuition = {
  title: string;
  code: string;
  campus: string;
  form: string;
  tuition: SourcedValue<number>;
  sourceUrl: string;
  programUrl: string | null;
  budgetPlaces: SourcedValue<number>;
  paidPlaces: SourcedValue<number>;
  exams: SourcedValue<string>;
  faculty: string | null;
  duration: string | null;
};

type MasterField = "budget" | "paid" | "exams";
type MasterFieldEvidence = {
  sourceId: string;
  sourceYear: number;
  status: DataStatus;
  note?: string | null;
  sourceLocator: {
    heading?: string;
    exactText?: string;
    publishedTitle?: string;
    examText?: string;
    table?: number;
    row?: number;
  };
};

function masterFact<T>(
  row: (typeof snapshot.masterTuition)[number],
  field: MasterField,
  value: T | null,
  fallbackSection: string,
): SourcedValue<T> {
  const evidence = (
    row as {
      fieldEvidence?: Partial<Record<MasterField, MasterFieldEvidence>>;
    }
  ).fieldEvidence?.[field];
  const section = evidence
    ? [
        evidence.sourceLocator.heading ?? evidence.sourceLocator.publishedTitle,
        row.code,
        evidence.sourceLocator.exactText ?? evidence.sourceLocator.examText,
        evidence.sourceLocator.table === undefined
          ? undefined
          : `таблица ${evidence.sourceLocator.table}, строка ${evidence.sourceLocator.row}`,
      ]
        .filter(Boolean)
        .join("; ")
    : fallbackSection;
  return fact(value, evidence?.sourceId ?? row.admissionSource, section, {
    year: evidence?.sourceYear,
    status: evidence?.status,
    note: evidence?.note ?? undefined,
  });
}

export const hseMasterTuition: HseMasterTuition[] = snapshot.masterTuition.map(
  (row) => ({
    title: row.title,
    code: row.code,
    campus: row.campus,
    form: row.form,
    tuition: fact(row.tuition, row.source, row.locator, { note: row.note }),
    sourceUrl: sources[row.source].url,
    programUrl: row.programUrl,
    budgetPlaces: masterFact(
      row,
      "budget",
      row.budget,
      "Паспорт программы, количество мест в 2026 году",
    ),
    paidPlaces: masterFact(
      row,
      "paid",
      row.paid,
      "Паспорт программы, количество мест в 2026 году",
    ),
    exams: masterFact(
      row,
      "exams",
      row.exams,
      "Паспорт программы, вступительные испытания в 2026 году",
    ),
    faculty: row.faculty,
    duration: row.duration,
  }),
);
