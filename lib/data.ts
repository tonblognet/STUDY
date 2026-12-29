import type { ProgramLevel } from "@/lib/admissions/constants";
import type {
  DataStatus,
  AdditionalExam,
  ExamRequirement,
  HistoricalPoint,
  ProgramTrust,
  SourcedValue,
} from "@/lib/admissions/types";
import { calculateCompleteness } from "@/lib/admissions/completeness";
import type { NextIntake } from "@/lib/admissions/next-intake";
import gpsExpertise from "@/data-sources/universities/academy-gps/expertise-2026.json";
import { gpsPaidIntake } from "@/data-sources/universities/academy-gps/intake-2027";
import mephiAdmissionEvidence from "@/data-sources/release/2026-12/evidence/2026-11-21-mephi-admissions.json";
import mguFollowup from "@/data-sources/universities/msu/review-2026-12-29.json";
import mguReview from "@/data-sources/universities/msu/review-2026-12-09.json";
import { hseProgramInputs } from "@/lib/hse-admissions";
import {
  packageProgramInputs,
  supersededProgramSlugs,
} from "@/lib/admissions/package-programs";
import {
  getMguExamRequirements,
  getMguDviMinimum,
  mguFact,
  MGU_RULES_SOURCE,
  MGU_REVIEW_DATE,
} from "./mgu-admissions";
import { getMguDetails, mguDormitoryConditions } from "./mgu-details";
import {
  completeMoscowDirectory,
  type DirectoryProvenance,
} from "./moscow-universities";
import { completeRussiaDirectory } from "./russia-universities";
import {
  expandedPrograms,
  expandedUniversities,
} from "@/lib/catalog-expansion";
import {
  getMguDvi,
  getMguEgeSubjects,
  getMguProgramLevel,
  getMguProgramPassingHistory,
  getMguProgramTags,
  getMguProgramTitle,
  MGU_CATALOG_SOURCE,
  MGU_DORMITORY_SOURCE,
  MGU_MILITARY_SOURCE,
  MGU_SCORE_ARCHIVE_SOURCE,
  mguCatalogPrograms,
} from "@/lib/mgu-data";

export type University = {
  id: string;
  slug: string;
  shortName: string;
  name: string;
  color: string;
  description: string;
  city: string;
  address: string;
  website: string;
  programsCount: number;
  logoUrl?: string;
  logoBackground?: string;
  logoSourceUrl: string;
  militaryCenter: boolean | null;
  militaryCenterSourceUrl?: string;
  militaryCenterCheckedAt?: string;
  admissionsUrl?: string;
  admissionsPhone?: string;
  admissionsEmail?: string;
  foundedYear?: number;
  dormitoriesCount?: number;
  faculties?: string[];
  factsSourceUrl?: string;
  directory?: DirectoryProvenance;
};

type Quotas = {
  special: SourcedValue<number>;
  separate: SourcedValue<number>;
  target: SourcedValue<number>;
  general: SourcedValue<number>;
};

export type Program = {
  id: string;
  slug: string;
  universitySlug: string;
  university: string;
  universityShort: string;
  code: string;
  title: string;
  level: ProgramLevel;
  form: "Очная" | "Очно-заочная" | "Заочная";
  duration: string;
  durationValue?: SourcedValue<string>;
  admissionsContact?: Record<
    "address" | "phone" | "email" | "website",
    SourcedValue<string>
  >;
  faculty: string | null;
  facultyValue?: SourcedValue<string>;
  campus: string | null;
  language: string;
  subjects: string[];
  examRequirements: ExamRequirement[];
  admissionConditions?: SourcedValue<string>[];
  nextIntake?: NextIntake;
  passingScore: number | null;
  passingScoreValue: SourcedValue<number>;
  passingScoreExamScale?: number | null;
  previousScores: { year: number; score: number | null }[];
  passingHistory: HistoricalPoint[];
  paidPassingHistory?: HistoricalPoint[];
  placesHistory: HistoricalPoint[];
  tuitionHistory: HistoricalPoint[];
  competitionHistory: HistoricalPoint[];
  minScore: number | null;
  budgetPlaces: number | null;
  budgetPlacesValue: SourcedValue<number>;
  paidPlaces: number | null;
  paidPlacesValue: SourcedValue<number>;
  tuition: number | null;
  tuitionValue: SourcedValue<number>;
  dvi: string | null;
  dviValue: SourcedValue<string>;
  dviMax: SourcedValue<number>;
  dviMinimum?: SourcedValue<number>;
  additionalExams?: AdditionalExam[];
  accreditation?: SourcedValue<boolean>;
  individualAchievementsMax: SourcedValue<number>;
  quotas: Quotas;
  hostel: SourcedValue<boolean>;
  militaryCenter: SourcedValue<boolean>;
  sourceUrl: string;
  admissionsUrl: string;
  updatedAt: string;
  verified: boolean;
  trust: ProgramTrust;
  tags: string[];
};

const CHECKED = "2026-08-05T12:00:00.000Z";
const NEXT = "2026-09-05T12:00:00.000Z";

function sourced<T>(
  value: T | null,
  year: number,
  status: DataStatus,
  sourceUrl: string,
  sourceName: string,
  extra: Partial<SourcedValue<T>> = {},
): SourcedValue<T> {
  return {
    value,
    year,
    status,
    sourceUrl,
    sourceName,
    retrievedAt: CHECKED,
    checkedAt: CHECKED,
    checkedBy: "Редакция Поступай",
    nextReviewAt: NEXT,
    ...extra,
  };
}

const unknownNumber = (year: number, url: string, name: string, note: string) =>
  sourced<number>(null, year, "not_published", url, name, { note });
const unknownBoolean = (
  year: number,
  url: string,
  name: string,
  note: string,
) => sourced<boolean>(null, year, "not_published", url, name, { note });
const naNumber = (year: number, url: string, name: string) =>
  sourced<number>(null, year, "not_applicable", url, name);
const naString = (year: number, url: string, name: string) =>
  sourced<string>(null, year, "not_applicable", url, name);

const moscowUniversities: University[] = completeMoscowDirectory([
  {
    id: "hse",
    slug: "hse",
    shortName: "ВШЭ",
    name: "Национальный исследовательский университет «Высшая школа экономики»",
    color: "#2968d9",
    description:
      "Официальные сведения первой очереди: программа, испытания, места, стоимость и проходные баллы из сводного документа приёмной кампании.",
    city: "Москва",
    address: "Москва",
    website: "https://www.hse.ru",
    programsCount: 1,
    logoUrl: "/university-logos/hse.svg",
    logoSourceUrl: "https://www.hse.ru/info/brandbook/",
    militaryCenter: null,
  },
  {
    id: "mai",
    slug: "mai",
    shortName: "МАИ",
    name: "Московский авиационный институт (национальный исследовательский университет)",
    color: "#265b8f",
    description:
      "Сведения о направлениях и контрольных цифрах приёма с официального портала приёмной комиссии.",
    city: "Москва",
    address: "Москва",
    website: "https://mai.ru",
    programsCount: 1,
    logoUrl: "https://mai.ru/favicon.ico",
    logoSourceUrl: "https://mai.ru/press/brand/",
    militaryCenter: true,
    militaryCenterSourceUrl: "https://priem.mai.ru/base/offers/programs-vuc/",
  },
  {
    id: "mipt",
    slug: "mipt",
    shortName: "МФТИ",
    name: "Московский физико-технический институт (национальный исследовательский университет)",
    color: "#b24a32",
    description:
      "Контрольные цифры приёма 2026 из официальной таблицы приёмной комиссии.",
    city: "Долгопрудный",
    address: "Долгопрудный, Московский регион",
    website: "https://mipt.ru",
    programsCount: 1,
    logoUrl: "https://mipt.ru/favicon.ico",
    logoSourceUrl: "https://mipt.ru/about/brandbook/",
    militaryCenter: null,
  },
  {
    id: "misis",
    slug: "misis",
    shortName: "МИСИС",
    name: "Национальный исследовательский технологический университет МИСИС",
    color: "#4b4f73",
    description: "Параметры программы 2026 с официальной страницы поступления.",
    city: "Москва",
    address: "Москва",
    website: "https://misis.ru",
    programsCount: 1,
    logoUrl: "/university-logos/misis.svg",
    logoSourceUrl: "https://misis.ru/university/rebranding/",
    militaryCenter: null,
  },
  {
    id: "mpei",
    slug: "mpei",
    shortName: "МЭИ",
    name: "Национальный исследовательский университет «МЭИ»",
    color: "#d35c38",
    description:
      "Испытания, места, проходной балл и стоимость из официального перечня программ 2026.",
    city: "Москва",
    address: "Москва",
    website: "https://mpei.ru",
    programsCount: 1,
    logoUrl:
      "https://mpei.ru/AboutUniverse/OficialInfo/Attributes/Documents/logo1.png",
    logoSourceUrl:
      "https://mpei.ru/AboutUniverse/OficialInfo/Attributes/Pages/default.aspx",
    militaryCenter: true,
    militaryCenterSourceUrl: "https://vuc.mpei.ru/about/Pages/default.aspx",
  },
  {
    id: "mephi",
    slug: "mephi",
    shortName: "МИФИ",
    name: "Национальный исследовательский ядерный университет «МИФИ»",
    color: "#2865c7",
    description:
      "Стоимость и параметры обучения с официального портала приёмной комиссии.",
    city: "Москва",
    address: "Москва",
    website: "https://mephi.ru",
    programsCount: 1,
    logoUrl:
      "https://mephi.ru/content/public/uploads/files/official/press/logo-without.png",
    logoSourceUrl: "https://mephi.ru/press/logo",
    militaryCenter: true,
    militaryCenterSourceUrl: "https://admission.mephi.ru/about/military",
  },
  {
    id: "rudn",
    slug: "rudn",
    shortName: "РУДН",
    name: "Российский университет дружбы народов имени Патриса Лумумбы",
    color: "#16836a",
    description:
      "Контрольные цифры приёма из официального приказа на 2026 год.",
    city: "Москва",
    address: "Москва",
    website: "https://www.rudn.ru",
    programsCount: 1,
    logoUrl:
      "https://www.rudn.ru/storage/media/page/5fa2779c-52fe-433c-815c-83c5edb5ef67/3Tv97BWW3GdamYlx7qMiYth8gPs9GB01OXv3njhr.png",
    logoSourceUrl: "https://www.rudn.ru/media/dlya-smi",
    militaryCenter: null,
  },
  {
    id: "ranepa",
    slug: "ranepa",
    shortName: "РАНХиГС",
    name: "Российская академия народного хозяйства и государственной службы при Президенте Российской Федерации",
    color: "#a84272",
    description:
      "Программа и вступительные испытания из официального перечня 2026.",
    city: "Москва",
    address: "Москва",
    website: "https://www.ranepa.ru",
    programsCount: 1,
    logoUrl: "/university-logos/ranepa.svg",
    logoSourceUrl: "https://www.ranepa.ru/",
    militaryCenter: null,
  },
  {
    id: "msu",
    slug: "mgu",
    shortName: "МГУ",
    name: "Московский государственный университет имени М. В. Ломоносова",
    color: "#6b52e5",
    description:
      "Классический университет с кампусом на Ленинских горах. Каталог охватывает официальный набор бакалавриата и специалитета 2026 года, а архив проходных баллов — кампании 2011–2025 годов.",
    city: "Москва",
    address: "119991, Москва, Ленинские горы, д. 1",
    website: "https://www.msu.ru",
    programsCount: mguCatalogPrograms.length,
    logoUrl: "/university-logos/mgu.ico",
    logoSourceUrl: "https://270.msu.ru/brandbook",
    militaryCenter: true,
    militaryCenterSourceUrl: MGU_MILITARY_SOURCE,
    admissionsUrl: "https://cpk.msu.ru/",
    admissionsPhone: "+7 (495) 939-33-98",
    admissionsEmail: "cpk@org.msu.ru",
    foundedYear: 1755,
    faculties: [
      "Естественные науки",
      "Инженерия и ИТ",
      "Медицина и биология",
      "Экономика и управление",
      "Гуманитарные науки",
      "Искусство и медиа",
    ],
    factsSourceUrl: "https://international.msu.ru/ru",
  },
  {
    id: "rea",
    slug: "rea",
    shortName: "РЭУ",
    name: "Российский экономический университет имени Г. В. Плеханова",
    color: "#8c3d44",
    description:
      "Параметры программы 2026 из официального каталога образовательных программ.",
    city: "Москва",
    address: "Москва",
    website: "https://www.rea.ru",
    programsCount: 1,
    logoUrl:
      "https://rea.ru/storage/image/20/201e327577d6c911f5bf1a8133a6ef5d.svg",
    logoSourceUrl: "https://rea.ru/education/ob-universitete/simvolika",
    militaryCenter: null,
  },
  ...expandedUniversities,
]);

export const universities: University[] =
  completeRussiaDirectory(moscowUniversities);

const bySlug = Object.fromEntries(
  universities.map((university) => [university.slug, university]),
);

const programsBase: Program[] = [];

function program(
  input: Omit<
    Program,
    | "university"
    | "universityShort"
    | "previousScores"
    | "verified"
    | "updatedAt"
  >,
): Program {
  const university = bySlug[input.universitySlug];
  const previousScores = input.passingHistory.map((point) => ({
    year: point.year,
    score: point.value,
  }));
  const result = {
    ...input,
    university: university.name,
    universityShort: university.shortName,
    previousScores,
    verified: input.trust.status === "verified",
    updatedAt: new Intl.DateTimeFormat("ru-RU", {
      dateStyle: "long",
      timeZone: "Europe/Moscow",
    }).format(new Date(input.trust.checkedAt)),
  };
  if (input.universitySlug === "mgu")
    result.trust.completeness = calculateCompleteness(result).percent;
  return result;
}

for (const input of hseProgramInputs) {
  const candidate = program(input);
  candidate.trust.completeness = calculateCompleteness(candidate).percent;
  programsBase.push(candidate);
}

// Cards from the common evidence packages (lib/admissions/package-programs.ts).
for (const input of packageProgramInputs) {
  const candidate = program(input);
  candidate.trust.completeness = calculateCompleteness(candidate).percent;
  programsBase.push(candidate);
}

const maiSource = "https://priem.mai.ru/foreign-applicants/bachelor/programs/";
programsBase.push(
  program({
    id: "mai-ami",
    slug: "mai-applied-math",
    universitySlug: "mai",
    code: "01.03.02",
    title: "Прикладная математика и информатика",
    level: "Бакалавриат",
    form: "Очная",
    duration: "4 года",
    faculty: null,
    campus: "Москва",
    language: "Русский",
    subjects: ["Математика", "Русский язык", "Информатика / Физика"],
    examRequirements: [
      {
        id: "mai-math",
        label: "Обязательный предмет",
        subjects: ["Математика"],
        minimum: unknownNumber(
          2026,
          maiSource,
          "МАИ",
          "Минимум требует сверки с отдельным документом 2026.",
        ),
        required: true,
      },
      {
        id: "mai-alt",
        label: "Один предмет на выбор",
        subjects: ["Информатика", "Физика"],
        minimum: unknownNumber(
          2026,
          maiSource,
          "МАИ",
          "Минимум требует сверки с отдельным документом 2026.",
        ),
        required: true,
      },
      {
        id: "mai-rus",
        label: "Обязательный предмет",
        subjects: ["Русский язык"],
        minimum: unknownNumber(
          2026,
          maiSource,
          "МАИ",
          "Минимум требует сверки с отдельным документом 2026.",
        ),
        required: true,
      },
    ],
    passingScore: null,
    passingScoreValue: sourced<number>(
      null,
      2025,
      "pending_review",
      maiSource,
      "МАИ",
      {
        sourceSection: "01.03.02, Москва, очная форма",
        note: "На странице показан балл 275, но в извлечённом заголовке таблицы не подтверждён год; до ручной проверки не публикуется как проходной.",
      },
    ),
    passingHistory: [],
    placesHistory: [
      sourced(125, 2026, "verified", maiSource, "МАИ", {
        sourceSection: "01.03.02, Москва, очная форма",
      }),
    ],
    tuitionHistory: [],
    competitionHistory: [],
    minScore: null,
    budgetPlaces: 125,
    budgetPlacesValue: sourced(125, 2026, "verified", maiSource, "МАИ", {
      sourceSection: "01.03.02, Москва, очная форма",
    }),
    paidPlaces: 55,
    paidPlacesValue: sourced(55, 2026, "verified", maiSource, "МАИ", {
      sourceSection: "01.03.02, Москва, очная форма",
    }),
    tuition: null,
    tuitionValue: unknownNumber(
      2026,
      "https://priem.mai.ru/orders/plan/cost/",
      "МАИ",
      "Документ стоимости обнаружен, сопоставление с программой ожидает проверки.",
    ),
    dvi: null,
    dviValue: naString(2026, maiSource, "МАИ"),
    dviMax: naNumber(2026, maiSource, "МАИ"),
    individualAchievementsMax: unknownNumber(
      2026,
      maiSource,
      "МАИ",
      "Не указано в строке программы.",
    ),
    quotas: {
      special: sourced(13, 2026, "verified", maiSource, "МАИ", {
        sourceSection: "01.03.02, квоты",
      }),
      separate: sourced(13, 2026, "verified", maiSource, "МАИ", {
        sourceSection: "01.03.02, квоты",
      }),
      target: sourced(8, 2026, "verified", maiSource, "МАИ", {
        sourceSection: "01.03.02, квоты",
      }),
      general: sourced(91, 2026, "verified", maiSource, "МАИ", {
        sourceSection: "01.03.02, общий конкурс",
      }),
    },
    hostel: unknownBoolean(
      2026,
      maiSource,
      "МАИ",
      "Не указано в таблице программы.",
    ),
    militaryCenter: unknownBoolean(
      2026,
      maiSource,
      "МАИ",
      "Не указано в таблице программы.",
    ),
    sourceUrl: maiSource,
    admissionsUrl: "https://priem.mai.ru/",
    trust: {
      dataYear: 2026,
      status: "pending_review",
      completeness: 55,
      checkedAt: CHECKED,
      checkedBy: "Редакция Поступай",
      nextReviewAt: NEXT,
      sourceName: "Приёмная комиссия МАИ",
      sourceSection: "01.03.02, Москва, очная форма",
      note: "Места и квоты подтверждены; проходной балл не опубликован до подтверждения года.",
    },
    tags: ["Математика", "ИТ"],
  }),
);

const miptSource = "https://pk.mipt.ru/bachelor/2026_places/";
programsBase.push(
  program({
    id: "mipt-ami",
    slug: "mipt-applied-math",
    universitySlug: "mipt",
    code: "01.03.02",
    title: "Прикладная математика и информатика",
    level: "Бакалавриат",
    form: "Очная",
    duration: "4 года",
    faculty: "ФПМИ (агрегировано по направлению)",
    campus: "Долгопрудный",
    language: "Русский",
    subjects: [],
    examRequirements: [],
    passingScore: null,
    passingScoreValue: unknownNumber(
      2025,
      miptSource,
      "МФТИ",
      "На странице плана приёма нет проходного балла.",
    ),
    passingHistory: [],
    placesHistory: [
      sourced(180, 2026, "verified", miptSource, "МФТИ", {
        sourceSection: "01.03.02, контрольные цифры приёма",
      }),
    ],
    tuitionHistory: [],
    competitionHistory: [],
    minScore: null,
    budgetPlaces: 180,
    budgetPlacesValue: sourced(180, 2026, "verified", miptSource, "МФТИ", {
      sourceSection: "01.03.02, контрольные цифры приёма",
    }),
    paidPlaces: 105,
    paidPlacesValue: sourced(105, 2026, "verified", miptSource, "МФТИ", {
      sourceSection: "01.03.02, платное обучение",
    }),
    tuition: null,
    tuitionValue: unknownNumber(
      2026,
      miptSource,
      "МФТИ",
      "Стоимость отсутствует в таблице мест.",
    ),
    dvi: null,
    dviValue: sourced<string>(
      null,
      2026,
      "pending_review",
      miptSource,
      "МФТИ",
      { note: "Испытания проверяются в отдельном документе." },
    ),
    dviMax: sourced<number>(null, 2026, "pending_review", miptSource, "МФТИ"),
    individualAchievementsMax: unknownNumber(
      2026,
      miptSource,
      "МФТИ",
      "Не указано в плане мест.",
    ),
    quotas: {
      special: sourced(18, 2026, "verified", miptSource, "МФТИ"),
      separate: sourced(18, 2026, "verified", miptSource, "МФТИ"),
      target: sourced(11, 2026, "verified", miptSource, "МФТИ"),
      general: sourced(133, 2026, "verified", miptSource, "МФТИ"),
    },
    hostel: unknownBoolean(
      2026,
      miptSource,
      "МФТИ",
      "Не указано в плане мест.",
    ),
    militaryCenter: unknownBoolean(
      2026,
      miptSource,
      "МФТИ",
      "Не указано в плане мест.",
    ),
    sourceUrl: miptSource,
    admissionsUrl: "https://pk.mipt.ru/",
    trust: {
      dataYear: 2026,
      status: "pending_review",
      completeness: 42,
      checkedAt: CHECKED,
      checkedBy: "Редакция Поступай",
      nextReviewAt: NEXT,
      sourceName: "Приёмная комиссия МФТИ",
      sourceSection: "01.03.02",
      note: "Места относятся к опубликованному плану направления. Уровень БВО, точная конкурсная группа, испытания и стоимость требуют сверки.",
    },
    tags: ["Математика", "ИТ"],
  }),
);

const misisSource =
  "https://misis.ru/applicants/admission/baccalaureate-and-specialty/faculties/analysis/";
const misisChecked = "2026-11-22T20:50:33Z";
programsBase.push(
  program({
    id: "misis-analysis",
    slug: "misis-system-analysis",
    universitySlug: "misis",
    code: "27.03.03",
    title: "Системный анализ и управление",
    level: "Бакалавриат",
    form: "Очная",
    duration: "4 года",
    faculty: "Институт компьютерных наук",
    facultyValue: sourced(
      "Институт компьютерных наук",
      2026,
      "verified",
      misisSource,
      "НИТУ МИСИС",
      { checkedAt: misisChecked, retrievedAt: misisChecked },
    ),
    campus: "Москва",
    language: "Русский",
    subjects: ["Математика", "Русский язык", "Физика / Химия / Информатика"],
    examRequirements: [
      {
        id: "misis-math",
        label: "Обязательный предмет",
        subjects: ["Математика"],
        minimum: sourced(60, 2026, "verified", misisSource, "НИТУ МИСИС", {
          sourceSection: "Минимальные баллы, бюджет",
        }),
        required: true,
      },
      {
        id: "misis-rus",
        label: "Обязательный предмет",
        subjects: ["Русский язык"],
        minimum: sourced(60, 2026, "verified", misisSource, "НИТУ МИСИС", {
          sourceSection: "Минимальные баллы, бюджет",
        }),
        required: true,
      },
      {
        id: "misis-alt",
        label: "Один предмет на выбор",
        subjects: ["Физика", "Химия", "Информатика"],
        minimum: sourced(60, 2026, "verified", misisSource, "НИТУ МИСИС", {
          sourceSection: "Минимальные баллы, бюджет",
        }),
        required: true,
      },
    ],
    passingScore: null,
    passingScoreValue: sourced<number>(
      null,
      2025,
      "not_applicable",
      misisSource,
      "НИТУ МИСИС",
      {
        note: "Первый приём по программе состоялся в 2026 году.",
      },
    ),
    passingHistory: [],
    placesHistory: [
      sourced(5, 2026, "verified", misisSource, "НИТУ МИСИС", {
        sourceSection: "Количество мест",
      }),
    ],
    tuitionHistory: [
      sourced(440_000, 2026, "verified", misisSource, "НИТУ МИСИС", {
        sourceSection: "Стоимость обучения",
      }),
    ],
    competitionHistory: [],
    minScore: 180,
    budgetPlaces: 5,
    budgetPlacesValue: sourced(5, 2026, "verified", misisSource, "НИТУ МИСИС", {
      sourceSection: "Количество мест",
    }),
    paidPlaces: 40,
    paidPlacesValue: sourced(40, 2026, "verified", misisSource, "НИТУ МИСИС", {
      sourceSection: "Количество мест",
    }),
    tuition: 440_000,
    tuitionValue: sourced(
      440_000,
      2026,
      "verified",
      misisSource,
      "НИТУ МИСИС",
      { sourceSection: "Стоимость обучения" },
    ),
    dvi: null,
    dviValue: naString(2026, misisSource, "НИТУ МИСИС"),
    dviMax: naNumber(2026, misisSource, "НИТУ МИСИС"),
    individualAchievementsMax: unknownNumber(
      2026,
      misisSource,
      "НИТУ МИСИС",
      "Не указано на странице программы.",
    ),
    quotas: {
      special: unknownNumber(
        2026,
        misisSource,
        "НИТУ МИСИС",
        "Не указано на странице программы.",
      ),
      separate: unknownNumber(
        2026,
        misisSource,
        "НИТУ МИСИС",
        "Не указано на странице программы.",
      ),
      target: unknownNumber(
        2026,
        misisSource,
        "НИТУ МИСИС",
        "Не указано на странице программы.",
      ),
      general: unknownNumber(
        2026,
        misisSource,
        "НИТУ МИСИС",
        "Не указано на странице программы.",
      ),
    },
    hostel: unknownBoolean(
      2026,
      misisSource,
      "НИТУ МИСИС",
      "Требуется отдельный источник.",
    ),
    militaryCenter: unknownBoolean(
      2026,
      misisSource,
      "НИТУ МИСИС",
      "Требуется отдельный источник.",
    ),
    sourceUrl: misisSource,
    admissionsUrl: "https://misis.ru/applicants/",
    trust: {
      dataYear: 2026,
      status: "verified",
      completeness: 68,
      checkedAt: misisChecked,
      checkedBy: "Редакция Поступай",
      nextReviewAt: NEXT,
      sourceName: "НИТУ МИСИС",
      sourceSection: "Системный анализ и управление",
      note: "Программа базового высшего образования. В сводке проходных баллов за 2026 год этап зачисления не указан.",
    },
    tags: ["Инженерия", "Новая программа"],
  }),
);

const mpeiSource = "https://pk.mpei.ru/info/speclist";
const mpeiOffice = "Приёмная комиссия НИУ МЭИ";
const mpeiPlanSource = "https://pk.mpei.ru/docs/quotas2026.pdf";
const mpeiRulesSource = "https://pk.mpei.ru/docs/rules_bach_2026.pdf";
const mpeiReview = {
  checkedAt: "2026-11-10T16:01:39.865Z",
  checkedBy: "Codex",
  nextReviewAt: undefined,
};
const mpeiContest =
  "09.03.03, ИнЭИ, Москва, очная форма, Прикладная информатика в экономике";
const mpeiPlanEvidence = {
  ...mpeiReview,
  retrievedAt: "2026-11-10T15:54:07.098Z",
  sourceKind: "pdf" as const,
  sourceDocumentTitle:
    "Количество мест, квоты и вступительные испытания НИУ МЭИ",
  sourcePage: 1,
  sourceSection: mpeiContest,
};
const mpeiCardEvidence = {
  ...mpeiReview,
  retrievedAt: "2026-11-10T15:53:32.385Z",
  sourceKind: "html" as const,
  sourceSection: mpeiContest,
};
const mpeiPlanNumber = (value: number, note?: string) =>
  sourced(value, 2026, "verified", mpeiPlanSource, mpeiOffice, {
    ...mpeiPlanEvidence,
    note,
  });
const mpeiBudget = mpeiPlanNumber(
  30,
  "Общий объём бюджетных мест по исходному плану приёма 2026 года.",
);
const mpeiTuition = sourced(420_000, 2026, "verified", mpeiSource, mpeiOffice, {
  ...mpeiCardEvidence,
  note: "Стоимость одного года обучения для очного профиля.",
});
const mpeiPass2025 = sourced(
  261,
  2025,
  "verified",
  "https://pk.mpei.ru/info/statlastyear25.html",
  mpeiOffice,
  {
    ...mpeiReview,
    retrievedAt: "2026-11-10T15:55:20.465Z",
    sourceKind: "html",
    sourceSection:
      "Очная форма, бюджетные места, Прикладная информатика, 09.03.03",
    note: "Проходной балл по итогам конкурса 2025 года. Шкала трёх испытаний до учёта достижений — 300 баллов по правилам 2025 года.",
  },
);
const mpeiPass2026 = sourced(
  269,
  2026,
  "verified",
  "https://pk.mpei.ru/inform/enrolled35ebacc.html",
  mpeiOffice,
  {
    ...mpeiReview,
    checkedAt: "2026-11-22T21:15:09Z",
    retrievedAt: "2026-11-22T21:15:09Z",
    sourceKind: "html",
    sourceSection: "09.03.03, очная, основные места в рамках КЦП",
    note: "Минимальная сумма с учётом индивидуальных достижений в списке зачисленных 7 августа 2026 года. Бюджетный основной этап.",
  },
);
programsBase.push(
  program({
    id: "mpei-applied-informatics",
    slug: "mpei-applied-informatics",
    universitySlug: "mpei",
    code: "09.03.03",
    title: "Прикладная информатика в экономике",
    level: "Бакалавриат",
    form: "Очная",
    duration: "4 года",
    durationValue: sourced(
      "4 года",
      2026,
      "verified",
      mpeiSource,
      mpeiOffice,
      mpeiCardEvidence,
    ),
    faculty: null,
    campus: "Москва",
    language: "Русский",
    subjects: ["Русский язык", "Математика", "Физика / Информатика"],
    examRequirements: [
      {
        id: "mpei-rus",
        label: "Обязательный предмет",
        subjects: ["Русский язык"],
        minimum: mpeiPlanNumber(40),
        required: true,
      },
      {
        id: "mpei-math",
        label: "Обязательный предмет",
        subjects: ["Математика"],
        minimum: mpeiPlanNumber(40),
        required: true,
      },
      {
        id: "mpei-alt",
        label: "Один предмет на выбор",
        subjects: ["Физика", "Информатика"],
        minimum: sourced<number>(
          null,
          2026,
          "not_applicable",
          mpeiPlanSource,
          mpeiOffice,
          {
            ...mpeiPlanEvidence,
            note: "Для физики и информатики действуют отдельные минимумы.",
          },
        ),
        subjectMinimums: {
          Физика: mpeiPlanNumber(41),
          Информатика: mpeiPlanNumber(46),
        },
        required: true,
      },
    ],
    passingScore: mpeiPass2025.value,
    passingScoreValue: mpeiPass2025,
    passingScoreExamScale: 300,
    passingHistory: [mpeiPass2025, mpeiPass2026],
    placesHistory: [mpeiBudget],
    tuitionHistory: [mpeiTuition],
    competitionHistory: [],
    minScore: null,
    budgetPlaces: mpeiBudget.value,
    budgetPlacesValue: mpeiBudget,
    paidPlaces: 60,
    paidPlacesValue: mpeiPlanNumber(
      60,
      "Основной договор. Для отдельного конкурса иностранных граждан в плане выделено ещё 5 мест.",
    ),
    tuition: mpeiTuition.value,
    tuitionValue: mpeiTuition,
    dvi: null,
    dviValue: sourced<string>(
      null,
      2026,
      "not_applicable",
      mpeiPlanSource,
      mpeiOffice,
      mpeiPlanEvidence,
    ),
    dviMax: sourced<number>(
      null,
      2026,
      "not_applicable",
      mpeiPlanSource,
      mpeiOffice,
      mpeiPlanEvidence,
    ),
    individualAchievementsMax: sourced(
      10,
      2026,
      "verified",
      mpeiRulesSource,
      mpeiOffice,
      {
        ...mpeiReview,
        retrievedAt: "2026-11-10T15:53:34.503Z",
        sourceKind: "pdf",
        sourceDocumentTitle: "Правила приёма НИУ МЭИ на 2026 год",
        sourcePage: 11,
        sourceSection: "Пункт 4.1, общие индивидуальные достижения",
        note: "Лимит общих достижений. Дополнительные баллы целевого конкурса учитываются отдельно.",
      },
    ),
    quotas: {
      special: mpeiPlanNumber(3, "Особая квота по исходному плану."),
      separate: mpeiPlanNumber(3, "Отдельная квота по исходному плану."),
      target: mpeiPlanNumber(1, "Целевая квота по исходному плану."),
      general: sourced<number>(
        null,
        2026,
        "pending_review",
        mpeiPlanSource,
        mpeiOffice,
        {
          ...mpeiPlanEvidence,
          note: "Из исходного плана следует 23 места (30 − 3 − 3 − 1). Итог после перераспределения квот требует подтверждения.",
        },
      ),
    },
    hostel: unknownBoolean(
      2026,
      mpeiSource,
      "НИУ МЭИ",
      "Требуется отдельный источник.",
    ),
    militaryCenter: unknownBoolean(
      2026,
      mpeiSource,
      "НИУ МЭИ",
      "Требуется отдельный источник.",
    ),
    sourceUrl: mpeiSource,
    admissionsUrl: "https://pk.mpei.ru/",
    trust: {
      dataYear: 2026,
      status: "pending_review",
      completeness: 92,
      checkedAt: mpeiReview.checkedAt,
      checkedBy: mpeiReview.checkedBy,
      sourceName: mpeiOffice,
      sourceDocumentTitle: mpeiPlanEvidence.sourceDocumentTitle,
      sourcePage: mpeiPlanEvidence.sourcePage,
      sourceSection: mpeiContest,
      note: "Итоговые места общего конкурса требуют подтверждения.",
    },
    tags: ["ИТ", "Экономика"],
  }),
);

const mephiSource =
  "https://admission.mephi.ru/admission/baccalaureate-and-specialty/education/paid-formation";
const mephiPlacesSource =
  "https://admission.mephi.ru/admission/baccalaureate-and-specialty/education/moscow";
const mephiExamsSource =
  "https://admission.mephi.ru/admission/baccalaureate-and-specialty/exams/list";
const mephiHostelSource =
  "https://admission.mephi.ru/admission/baccalaureate-and-specialty/documents";
const mephiMilitarySource = "https://admission.mephi.ru/about/military";
const mephiBudgetResults = new Map(
  mephiAdmissionEvidence.results2026Budget
    .filter((result) => result.codes.length === 1)
    .map((result) => [result.codes[0], result]),
);
programsBase.push(
  program({
    id: "mephi-nuclear",
    slug: "mephi-nuclear-physics",
    universitySlug: "mephi",
    code: "14.03.02",
    title: "Ядерные физика и технологии",
    level: "Бакалавриат",
    form: "Очная",
    duration: "4 года",
    faculty: null,
    campus: "Москва",
    language: "Русский",
    subjects: ["Физика", "Математика", "Русский язык"],
    examRequirements: [
      {
        id: "mephi-nuclear-physics",
        label: "Обязательный предмет",
        subjects: ["Физика"],
        minimum: sourced(
          75,
          2026,
          "verified",
          mephiExamsSource,
          "Приёмная комиссия НИЯУ МИФИ",
          { sourceSection: "14.03.02" },
        ),
        required: true,
      },
      {
        id: "mephi-nuclear-math",
        label: "Обязательный предмет",
        subjects: ["Математика"],
        minimum: sourced(
          75,
          2026,
          "verified",
          mephiExamsSource,
          "Приёмная комиссия НИЯУ МИФИ",
          { sourceSection: "14.03.02" },
        ),
        required: true,
      },
      {
        id: "mephi-nuclear-russian",
        label: "Обязательный предмет",
        subjects: ["Русский язык"],
        minimum: sourced(
          70,
          2026,
          "verified",
          mephiExamsSource,
          "Приёмная комиссия НИЯУ МИФИ",
          { sourceSection: "14.03.02" },
        ),
        required: true,
      },
    ],
    passingScore: null,
    passingScoreValue: unknownNumber(
      2025,
      mephiPlacesSource,
      "НИЯУ МИФИ",
      "Проходной балл кампании 2026 появится только после зачисления.",
    ),
    passingHistory: [],
    placesHistory: [],
    tuitionHistory: [
      sourced(
        600_000,
        2026,
        "verified",
        mephiSource,
        "Приёмная комиссия НИЯУ МИФИ",
        {
          sourceSection: "14.03.02",
          note: "Годовая цена вычислена из двух семестров по 300 000 ₽; исходная семестровая цена сохранена в примечании.",
        },
      ),
    ],
    competitionHistory: [],
    minScore: null,
    budgetPlaces: null,
    budgetPlacesValue: unknownNumber(
      2026,
      mephiPlacesSource,
      "НИЯУ МИФИ",
      "Опубликовано 115 мест на общую группу 14.03.01 и 14.03.02; раздельное число для программы не подменяем.",
    ),
    paidPlaces: null,
    paidPlacesValue: unknownNumber(
      2026,
      mephiPlacesSource,
      "НИЯУ МИФИ",
      "Опубликовано 20 мест на общую группу 14.03.01 и 14.03.02; раздельное число для программы не подменяем.",
    ),
    tuition: 600_000,
    tuitionValue: sourced(
      600_000,
      2026,
      "verified",
      mephiSource,
      "Приёмная комиссия НИЯУ МИФИ",
      { sourceSection: "14.03.02", note: "2 × 300 000 ₽ за семестр." },
    ),
    dvi: null,
    dviValue: sourced<string>(
      null,
      2026,
      "pending_review",
      mephiSource,
      "НИЯУ МИФИ",
      { note: "Набор испытаний проверяется по отдельному перечню." },
    ),
    dviMax: sourced<number>(
      null,
      2026,
      "pending_review",
      mephiSource,
      "НИЯУ МИФИ",
    ),
    individualAchievementsMax: unknownNumber(
      2026,
      mephiSource,
      "НИЯУ МИФИ",
      "Не указано на странице стоимости.",
    ),
    quotas: {
      special: unknownNumber(
        2026,
        mephiSource,
        "НИЯУ МИФИ",
        "Требуется план приёма.",
      ),
      separate: unknownNumber(
        2026,
        mephiSource,
        "НИЯУ МИФИ",
        "Требуется план приёма.",
      ),
      target: unknownNumber(
        2026,
        mephiSource,
        "НИЯУ МИФИ",
        "Требуется план приёма.",
      ),
      general: unknownNumber(
        2026,
        mephiSource,
        "НИЯУ МИФИ",
        "Требуется план приёма.",
      ),
    },
    hostel: sourced(
      true,
      2026,
      "verified",
      mephiHostelSource,
      "Приёмная комиссия НИЯУ МИФИ",
      {
        note: "На официальной странице документов опубликован раздел об общежитиях.",
      },
    ),
    militaryCenter: sourced(
      true,
      2026,
      "verified",
      mephiMilitarySource,
      "Военный учебный центр НИЯУ МИФИ",
    ),
    sourceUrl: mephiSource,
    admissionsUrl: "https://admission.mephi.ru/",
    trust: {
      dataYear: 2026,
      status: "pending_review",
      completeness: 64,
      checkedAt: CHECKED,
      checkedBy: "Редакция Поступай",
      nextReviewAt: NEXT,
      sourceName: "Приёмная комиссия НИЯУ МИФИ",
      sourceSection: "14.03.02",
      note: "Минимумы ЕГЭ, стоимость, общежитие и ВУЦ подтверждены отдельными официальными страницами. Условия ДВИ и разбивка общих мест по программам требуют сверки.",
    },
    tags: ["Физика", "Ядерные технологии"],
  }),
);

type MephiProgramSeed = {
  id: string;
  slug: string;
  code: string;
  title: string;
  firstSubject: string;
  alternatives: string[];
  budgetPlaces: number | null;
  paidPlaces: number | null;
  placesNote?: string;
  tags: string[];
};

const mephiProgramSeeds: MephiProgramSeed[] = [
  {
    id: "mephi-applied-math",
    slug: "mephi-applied-math-and-informatics",
    code: "01.03.02",
    title: "Прикладная математика и информатика",
    firstSubject: "Математика",
    alternatives: ["Физика", "Информатика"],
    budgetPlaces: 52,
    paidPlaces: 35,
    tags: ["Математика", "ИТ"],
  },
  {
    id: "mephi-applied-physics",
    slug: "mephi-applied-mathematics-and-physics",
    code: "03.03.01",
    title: "Прикладные математика и физика",
    firstSubject: "Физика",
    alternatives: ["Математика"],
    budgetPlaces: null,
    paidPlaces: null,
    placesNote:
      "117 бюджетных и 25 платных мест опубликованы общей группой для 03.03.01 и 03.03.02.",
    tags: ["Физика", "Математика"],
  },
  {
    id: "mephi-computing",
    slug: "mephi-informatics-and-computing",
    code: "09.03.01",
    title: "Информатика и вычислительная техника",
    firstSubject: "Математика",
    alternatives: ["Физика", "Информатика"],
    budgetPlaces: null,
    paidPlaces: null,
    placesNote:
      "120 бюджетных и 110 платных мест опубликованы общей группой для направлений 09.03.01–09.03.04.",
    tags: ["ИТ", "Вычислительная техника"],
  },
  {
    id: "mephi-applied-informatics",
    slug: "mephi-applied-informatics",
    code: "09.03.03",
    title: "Прикладная информатика",
    firstSubject: "Математика",
    alternatives: ["Физика", "Информатика"],
    budgetPlaces: null,
    paidPlaces: null,
    placesNote:
      "120 бюджетных и 110 платных мест опубликованы общей группой для направлений 09.03.01–09.03.04.",
    tags: ["ИТ", "Цифровые продукты"],
  },
  {
    id: "mephi-information-security",
    slug: "mephi-information-security",
    code: "10.03.01",
    title: "Информационная безопасность",
    firstSubject: "Математика",
    alternatives: ["Физика", "Информатика"],
    budgetPlaces: 95,
    paidPlaces: 40,
    tags: ["Информационная безопасность", "ИТ"],
  },
  {
    id: "mephi-electronics",
    slug: "mephi-electronics-and-nanoelectronics",
    code: "11.03.04",
    title: "Электроника и наноэлектроника",
    firstSubject: "Физика",
    alternatives: ["Математика", "Информатика"],
    budgetPlaces: 38,
    paidPlaces: 10,
    tags: ["Электроника", "Нанотехнологии"],
  },
  {
    id: "mephi-biotechnical",
    slug: "mephi-biotechnical-systems",
    code: "12.03.04",
    title: "Биотехнические системы и технологии",
    firstSubject: "Физика",
    alternatives: ["Математика", "Информатика", "Химия", "Биология"],
    budgetPlaces: 26,
    paidPlaces: 10,
    tags: ["Биотехнологии", "Медтех"],
  },
  {
    id: "mephi-robotics",
    slug: "mephi-mechatronics-and-robotics",
    code: "15.03.06",
    title: "Мехатроника и робототехника",
    firstSubject: "Математика",
    alternatives: ["Физика", "Информатика"],
    budgetPlaces: 45,
    paidPlaces: 10,
    tags: ["Робототехника", "Инженерия"],
  },
  {
    id: "mephi-chemistry",
    slug: "mephi-chemical-technology",
    code: "18.03.01",
    title: "Химическая технология",
    firstSubject: "Химия",
    alternatives: ["Информатика", "Физика", "Математика"],
    budgetPlaces: 10,
    paidPlaces: 10,
    tags: ["Химия", "Технологии"],
  },
  {
    id: "mephi-materials",
    slug: "mephi-materials-science",
    code: "22.03.01",
    title: "Материаловедение и технологии материалов",
    firstSubject: "Математика",
    alternatives: ["Физика", "Химия"],
    budgetPlaces: 15,
    paidPlaces: 5,
    tags: ["Материаловедение", "Инженерия"],
  },
  {
    id: "mephi-systems-analysis",
    slug: "mephi-systems-analysis-and-management",
    code: "27.03.03",
    title: "Системный анализ и управление",
    firstSubject: "Математика",
    alternatives: ["Физика", "Информатика"],
    budgetPlaces: 30,
    paidPlaces: 10,
    tags: ["Системный анализ", "Управление"],
  },
];

function mephiExamRequirements(seed: MephiProgramSeed): ExamRequirement[] {
  const requirement = (
    suffix: string,
    label: string,
    subjects: string[],
    minimum: number,
  ): ExamRequirement => ({
    id: `${seed.id}-${suffix}`,
    label,
    subjects,
    minimum: sourced(
      minimum,
      2026,
      "verified",
      mephiExamsSource,
      "Приёмная комиссия НИЯУ МИФИ",
      { sourceSection: seed.code },
    ),
    required: true,
  });
  return [
    requirement("first", "Обязательный предмет", [seed.firstSubject], 75),
    requirement("alternative", "Один предмет по выбору", seed.alternatives, 75),
    requirement("russian", "Обязательный предмет", ["Русский язык"], 70),
  ];
}

for (const seed of mephiProgramSeeds) {
  const budgetResult = mephiBudgetResults.get(seed.code);
  const resultSource = mephiAdmissionEvidence.sources["results-2026"];
  const budgetScore = budgetResult?.value ?? null;
  const passingScoreValue = sourced(
    budgetScore,
    resultSource.sourceYear,
    budgetScore === null ? "not_published" : "verified",
    resultSource.sourceUrl,
    "Официальный сайт НИЯУ МИФИ",
    {
      checkedAt: resultSource.checkedAt,
      retrievedAt: resultSource.checkedAt,
      nextReviewAt: undefined,
      sourceKind: "html",
      sourceSection: budgetResult?.sourceSection,
      note:
        budgetResult?.note ??
        budgetResult?.stage ??
        "В итогах бюджетного приёма 2026 года отдельный проходной по этому направлению не указан.",
    },
  );
  const budgetPlacesValue =
    seed.budgetPlaces === null
      ? sourced<number>(
          null,
          2026,
          "not_published",
          mephiPlacesSource,
          "Приёмная комиссия НИЯУ МИФИ",
          { sourceSection: seed.code, note: seed.placesNote },
        )
      : sourced(
          seed.budgetPlaces,
          2026,
          "verified",
          mephiPlacesSource,
          "Приёмная комиссия НИЯУ МИФИ",
          { sourceSection: seed.code },
        );
  const paidPlacesValue =
    seed.paidPlaces === null
      ? sourced<number>(
          null,
          2026,
          "not_published",
          mephiPlacesSource,
          "Приёмная комиссия НИЯУ МИФИ",
          { sourceSection: seed.code, note: seed.placesNote },
        )
      : sourced(
          seed.paidPlaces,
          2026,
          "verified",
          mephiPlacesSource,
          "Приёмная комиссия НИЯУ МИФИ",
          { sourceSection: seed.code },
        );
  const unknownQuota = (name: string) =>
    unknownNumber(
      2026,
      mephiPlacesSource,
      "Приёмная комиссия НИЯУ МИФИ",
      `${name} не выделена для этой программы в опубликованной таблице.`,
    );

  programsBase.push(
    program({
      id: seed.id,
      slug: seed.slug,
      universitySlug: "mephi",
      code: seed.code,
      title: seed.title,
      level: "Бакалавриат",
      form: "Очная",
      duration: "4 года",
      faculty: null,
      campus: "Москва",
      language: "Русский",
      subjects: [
        seed.firstSubject,
        seed.alternatives.join(" / "),
        "Русский язык",
      ],
      examRequirements: mephiExamRequirements(seed),
      passingScore: passingScoreValue.value,
      passingScoreValue,
      passingScoreExamScale: passingScoreValue.value === null ? null : 300,
      passingHistory:
        passingScoreValue.value === null ? [] : [passingScoreValue],
      placesHistory: seed.budgetPlaces === null ? [] : [budgetPlacesValue],
      tuitionHistory: [],
      competitionHistory: [],
      minScore: 70,
      budgetPlaces: seed.budgetPlaces,
      budgetPlacesValue,
      paidPlaces: seed.paidPlaces,
      paidPlacesValue,
      tuition: null,
      tuitionValue: unknownNumber(
        2026,
        mephiSource,
        "Приёмная комиссия НИЯУ МИФИ",
        "Стоимость по конкретному профилю требует отдельной сверки.",
      ),
      dvi: null,
      dviValue: naString(2026, mephiExamsSource, "Приёмная комиссия НИЯУ МИФИ"),
      dviMax: naNumber(2026, mephiExamsSource, "Приёмная комиссия НИЯУ МИФИ"),
      individualAchievementsMax: unknownNumber(
        2026,
        mephiExamsSource,
        "Приёмная комиссия НИЯУ МИФИ",
        "Предел индивидуальных достижений проверяется по правилам приёма.",
      ),
      quotas: {
        special: unknownQuota("Особая квота"),
        separate: unknownQuota("Отдельная квота"),
        target: unknownQuota("Целевая квота"),
        general: unknownQuota("Основные места"),
      },
      hostel: sourced(
        true,
        2026,
        "verified",
        mephiHostelSource,
        "Приёмная комиссия НИЯУ МИФИ",
      ),
      militaryCenter: sourced(
        true,
        2026,
        "verified",
        mephiMilitarySource,
        "Военный учебный центр НИЯУ МИФИ",
      ),
      sourceUrl: mephiPlacesSource,
      admissionsUrl: "https://admission.mephi.ru/",
      trust: {
        dataYear: 2026,
        status: "verified",
        completeness: seed.budgetPlaces === null ? 55 : 62,
        checkedAt: CHECKED,
        checkedBy: "Редакция Поступай",
        nextReviewAt: NEXT,
        sourceName: "Приёмная комиссия НИЯУ МИФИ",
        sourceSection: seed.code,
        note: "Программа, испытания и места перенесены с официальных страниц. Неизвестные значения не вычисляются из общих конкурсных групп.",
      },
      tags: seed.tags,
    }),
  );
}

const rudnReviewedAt = "2026-11-10T16:02:24.878Z";
const rudnNextReviewAt = "2026-12-10T16:02:24.878Z";
const rudnSources = {
  profile: {
    url: "https://admission.rudn.ru/undergraduate/directions/programs/prikladnaya_matematika_i_programmirovanie_ochnaya102234_6213629/8412497/",
    sourceKind: "html",
    retrievedAt: "2026-11-10T15:54:05.937Z",
    sourceDocumentTitle:
      "Очная программа «Прикладная математика и программирование»",
  },
  rules: {
    url: "https://admission.rudn.ru/upload/base64_files/1fa/4bxvpcz0j1zqw392fc0ejk4ey5952iso.pdf",
    sourceKind: "pdf",
    retrievedAt: "2026-11-10T15:55:25.528Z",
    sourceDocumentTitle:
      "Правила приёма РУДН на 2026/27 учебный год в редакции от 15 мая 2026 года",
  },
  budget: {
    url: "https://admission.rudn.ru/upload/base64_files/5ad/y5kycdw3elg7yrxeao4aeuxbteoxa0xj.pdf",
    sourceKind: "pdf",
    retrievedAt: "2026-11-10T15:55:24.501Z",
    sourceDocumentTitle:
      "Приказ № 207 от 15 апреля 2026 года о распределении бюджетных мест",
    sourcePage: 5,
    sourceSection: "Очная форма, ФФМЕН, строка 58, направление 01.03.02",
  },
  paid: {
    url: "https://admission.rudn.ru/upload/base64_files/6c7/5s8i29jddjzlx0mj0k6zpda856g1qcyt.pdf",
    sourceKind: "pdf",
    retrievedAt: "2026-11-10T15:55:22.633Z",
    sourceDocumentTitle:
      "Приказ № 208 от 15 апреля 2026 года о количестве мест по договорам",
    sourcePage: 4,
    sourceSection: "Приложение 1, ФФМЕН, 01.03.02, шифр НП, очная колонка",
  },
  price: {
    url: "https://admission.rudn.ru/upload/base64_files/55d/48e6mnlb4vhj1y3k7p80vgrwgvmw7ut3.docx",
    sourceKind: "docx",
    retrievedAt: "2026-11-10T15:56:46.965Z",
    sourceDocumentTitle:
      "Стоимость обучения для поступающих в 2026/27 учебном году",
    sourceSection: "Первая таблица, строка 55, ФФМЕН, 01.03.02, индекс НПб1д4",
  },
  history: {
    url: "https://admission.rudn.ru/upload/Prokhodnye_balli_na_byudzhet_RUDN_2022_2026.pdf",
    sourceKind: "pdf",
    retrievedAt: "2026-11-22T21:39:27Z",
    sourceDocumentTitle: "Проходные баллы на бюджет за 2022–2026 годы",
    sourcePage: 1,
    sourceSection: "01.03.02, ФФМиЕН, очная форма, 2026 год",
  },
} as const;

function rudnFact<T>(
  value: T | null,
  status: DataStatus,
  source: keyof typeof rudnSources,
  details: Partial<SourcedValue<T>> = {},
): SourcedValue<T> {
  const { url, ...sourceDetails } = rudnSources[source];
  return sourced(value, 2026, status, url, "РУДН", {
    ...sourceDetails,
    checkedAt: rudnReviewedAt,
    nextReviewAt: rudnNextReviewAt,
    ...details,
  });
}

const rudnExamEvidence = {
  sourcePage: 74,
  sourceSection:
    "ФФМЕН, 01.03.02, профиль «Прикладная математика и программирование», колонки ЕГЭ для бюджета и договора",
};
const rudnBudgetPlaces = rudnFact(49, "verified", "budget", {
  note: "Общий утверждённый план бюджетных мест на очной форме, включая квоты.",
});
const rudnTuition = rudnFact(285_000, "verified", "price", {
  note: "Опубликованная годовая стоимость для поступающих в 2026/27 учебном году, граждан РФ и стран СНГ.",
});

programsBase.push(
  program({
    id: "rudn-ami",
    slug: "rudn-applied-math",
    universitySlug: "rudn",
    code: "01.03.02",
    title:
      "Прикладная математика и информатика — Прикладная математика и программирование",
    level: "Бакалавриат",
    form: "Очная",
    duration: "4 года",
    durationValue: rudnFact("4 года", "verified", "profile", {
      sourceSection: "Срок обучения очной программы ФФМЕН",
    }),
    faculty: "Факультет физико-математических и естественных наук",
    campus: "Москва",
    language: "Русский",
    subjects: ["Математика", "Информатика / Физика", "Русский язык"],
    examRequirements: [
      {
        id: "rudn-math",
        label: "Обязательный предмет",
        subjects: ["Математика"],
        minimum: rudnFact(40, "verified", "rules", rudnExamEvidence),
        required: true,
      },
      {
        id: "rudn-alt",
        label: "Группа испытаний",
        subjects: ["Информатика", "Физика"],
        minimum: rudnFact<number>(null, "not_applicable", "rules", {
          ...rudnExamEvidence,
          note: "У предметов по выбору разные пороги.",
        }),
        subjectMinimums: {
          Информатика: rudnFact(46, "verified", "rules", rudnExamEvidence),
          Физика: rudnFact(41, "verified", "rules", rudnExamEvidence),
        },
        required: true,
      },
      {
        id: "rudn-rus",
        label: "Обязательный предмет",
        subjects: ["Русский язык"],
        minimum: rudnFact(40, "verified", "rules", rudnExamEvidence),
        required: true,
      },
    ],
    passingScore: null,
    passingScoreValue: rudnFact<number>(null, "pending_review", "history", {
      checkedAt: "2026-11-22T21:39:27Z",
      note: "Архив приводит итог 2026 года по направлению 01.03.02 ФФМиЕН. Отдельный этап зачисления и привязка к профилю не указаны.",
    }),
    passingScoreExamScale: null,
    passingHistory: [],
    placesHistory: [rudnBudgetPlaces],
    tuitionHistory: [rudnTuition],
    competitionHistory: [],
    minScore: null,
    budgetPlaces: rudnBudgetPlaces.value,
    budgetPlacesValue: rudnBudgetPlaces,
    paidPlaces: 17,
    paidPlacesValue: rudnFact(17, "verified", "paid"),
    tuition: rudnTuition.value,
    tuitionValue: rudnTuition,
    dvi: null,
    dviValue: rudnFact<string>(null, "not_applicable", "rules", {
      ...rudnExamEvidence,
      note: "Для этой группы дополнительных испытаний сверх опубликованного набора ЕГЭ нет.",
    }),
    dviMax: rudnFact<number>(null, "not_applicable", "rules", rudnExamEvidence),
    individualAchievementsMax: rudnFact(10, "verified", "rules", {
      sourcePage: 14,
      sourceSection: "Пункт 48.1.1, общий лимит индивидуальных достижений",
    }),
    quotas: {
      special: rudnFact<number>(null, "conflicting_sources", "budget", {
        note: "Приказ от 15 апреля указывает 5 мест, интерактивный перечень РУДН указывает 4. Датированная итоговая разбивка требует сверки.",
      }),
      separate: rudnFact(5, "verified", "budget"),
      target: rudnFact(1, "verified", "budget"),
      general: rudnFact<number>(null, "conflicting_sources", "budget", {
        note: "Приказ от 15 апреля указывает 38 мест общего конкурса. На портале показано 39 бюджетных мест без явной привязки к общему конкурсу.",
      }),
    },
    hostel: rudnFact<boolean>(null, "pending_review", "profile"),
    militaryCenter: rudnFact<boolean>(null, "pending_review", "profile"),
    sourceUrl: rudnSources.profile.url,
    admissionsUrl: rudnSources.profile.url,
    trust: {
      dataYear: 2026,
      status: "pending_review",
      completeness: 72,
      checkedAt: rudnReviewedAt,
      checkedBy: "Редакция Поступай",
      nextReviewAt: rudnNextReviewAt,
      sourceName: "РУДН",
      sourceDocumentTitle: rudnSources.profile.sourceDocumentTitle,
      sourceSection:
        "ФФМЕН, 01.03.02 «Прикладная математика и информатика», очный профиль НПб",
      note: "Подтверждены испытания, план мест и стоимость. Разбивка общего конкурса и особой квоты и сопоставимый проходной балл требуют сверки.",
    },
    tags: ["Математика", "ИТ"],
  }),
);

const ranepaSource =
  "https://www.ranepa.ru/upload/doc/pk/2026/Perechen_VI-2026.pdf";
const ranepaProgramUrl =
  "https://www.ranepa.ru/bakalavriat/napravleniya-i-programmy/010248/";
const ranepaSection =
  "09.03.03, Цифровые технологии и разработка информационных систем, очная форма, Москва";
const ranepaChecked = "2026-11-22T21:30:06Z";
const ranepaExamSource =
  "https://www.ranepa.ru/upload/doc/pk/2026/min_ball_2026.pdf";
const ranepaMinima = (value: number) =>
  sourced(value, 2026, "verified", ranepaExamSource, "РАНХиГС", {
    sourceKind: "pdf",
    sourcePage: 1,
    sourceSection: "Очная форма, места в рамках контрольных цифр приёма",
    checkedAt: "2026-11-22T21:34:18Z",
    retrievedAt: "2026-11-22T21:34:18Z",
  });
const ranepaPaidMinimum = (value: number) => ({
  ...ranepaMinima(value),
  sourceSection:
    "Очная форма, места по договорам об оказании платных образовательных услуг",
});
const ranepaQuotaSource =
  "https://www.ranepa.ru/upload/doc/pk/2026/%D0%A6%D0%B8%D1%84%D1%80%D1%8B_%D0%91%D0%AE%D0%94%D0%96%D0%95%D0%A2_%D0%91%D0%90%D0%9A%20%D0%9C%D0%9E%D0%A1%D0%9A%D0%9E%D0%92%D0%A1%D0%9A%D0%98%D0%99_%D0%9A%D0%90%D0%9C%D0%9F%D0%A3%D0%A1%20%D1%81%20%D0%BA%D0%B2%D0%BE%D1%82%D0%B0%D0%BC%D0%B8.pdf";
const ranepaSeat = (value: number, sourceSection: string) =>
  sourced(value, 2026, "verified", ranepaQuotaSource, "РАНХиГС", {
    sourceKind: "pdf",
    sourcePage: 1,
    sourceSection: `${ranepaSection}, ${sourceSection}`,
    checkedAt: ranepaChecked,
    retrievedAt: ranepaChecked,
  });
const ranepaBudget = ranepaSeat(23, "всего мест по плану");
const ranepaPaid = sourced(67, 2026, "verified", ranepaProgramUrl, "РАНХиГС", {
  sourceKind: "html",
  sourceSection: "Места договор/бюджет",
  checkedAt: ranepaChecked,
  retrievedAt: ranepaChecked,
});
const ranepaTuition = sourced(
  475_000,
  2026,
  "verified",
  "https://www.ranepa.ru/upload/doc/platnye/2026/02-00851_001_04.05.2026.pdf",
  "РАНХиГС",
  {
    sourceKind: "pdf",
    sourcePage: 3,
    sourceSection: ranepaSection,
    note: "Стоимость первого курса для набора 2026/27.",
    checkedAt: "2026-11-22T21:21:54Z",
    retrievedAt: "2026-11-22T21:21:54Z",
  },
);
const ranepaNoDvi = {
  sourceKind: "pdf" as const,
  sourcePage: 1,
  sourceSection: ranepaSection,
  checkedAt: "2026-11-22T21:21:53Z",
  retrievedAt: "2026-11-22T21:21:53Z",
};
programsBase.push(
  program({
    id: "ranepa-digital",
    slug: "ranepa-digital-systems",
    universitySlug: "ranepa",
    code: "09.03.03",
    title: "Цифровые технологии и разработка информационных систем",
    level: "Бакалавриат",
    form: "Очная",
    duration: "4 года",
    faculty: "Институт экономики, математики и информационных технологий",
    campus: "Москва",
    language: "Русский",
    subjects: ["Математика", "Русский язык", "Физика / Информатика"],
    examRequirements: [
      {
        id: "ranepa-digital-math",
        paidSubjectMinimums: { Математика: ranepaPaidMinimum(40) },
        label: "Обязательный предмет",
        subjects: ["Математика"],
        minimum: ranepaMinima(60),
        required: true,
      },
      {
        id: "ranepa-digital-russian",
        paidSubjectMinimums: { "Русский язык": ranepaPaidMinimum(40) },
        label: "Обязательный предмет",
        subjects: ["Русский язык"],
        minimum: ranepaMinima(70),
        required: true,
      },
      {
        id: "ranepa-digital-alternative",
        paidSubjectMinimums: {
          Физика: ranepaPaidMinimum(41),
          Информатика: ranepaPaidMinimum(46),
        },
        label: "Один предмет на выбор",
        subjects: ["Физика", "Информатика"],
        minimum: ranepaMinima(60),
        required: true,
      },
    ],
    passingScore: null,
    passingScoreValue: sourced<number>(
      null,
      2026,
      "pending_review",
      "https://www.ranepa.ru/bakalavriat/prokhodnoy-ball/",
      "РАНХиГС",
      {
        sourceSection: ranepaSection,
        note: "В сводке для опубликованного результата не указан этап зачисления.",
        checkedAt: "2026-11-22T21:20:23Z",
        retrievedAt: "2026-11-22T21:20:23Z",
      },
    ),
    passingHistory: [],
    placesHistory: [ranepaBudget],
    tuitionHistory: [ranepaTuition],
    competitionHistory: [],
    minScore: null,
    budgetPlaces: ranepaBudget.value,
    budgetPlacesValue: ranepaBudget,
    paidPlaces: ranepaPaid.value,
    paidPlacesValue: ranepaPaid,
    tuition: ranepaTuition.value,
    tuitionValue: ranepaTuition,
    dvi: null,
    dviValue: sourced<string>(
      null,
      2026,
      "not_applicable",
      ranepaSource,
      "РАНХиГС",
      ranepaNoDvi,
    ),
    dviMax: sourced<number>(
      null,
      2026,
      "not_applicable",
      ranepaSource,
      "РАНХиГС",
      ranepaNoDvi,
    ),
    individualAchievementsMax: sourced(
      10,
      2026,
      "verified",
      "https://www.ranepa.ru/upload/doc/pk/2026/Pravila_priema_bac_spec_2026.pdf",
      "РАНХиГС",
      {
        sourceKind: "pdf",
        sourcePage: 20,
        sourceSection: "Лимит за общие индивидуальные достижения",
        checkedAt: "2026-11-22T21:24:36Z",
        retrievedAt: "2026-11-22T21:24:36Z",
      },
    ),
    quotas: {
      special: ranepaSeat(3, "особая квота по плану"),
      separate: ranepaSeat(3, "отдельная квота по плану"),
      target: ranepaSeat(0, "целевая квота по плану"),
      general: ranepaSeat(17, "основные места по плану"),
    },
    hostel: unknownBoolean(
      2026,
      ranepaSource,
      "РАНХиГС",
      "Требуется отдельный источник.",
    ),
    militaryCenter: unknownBoolean(
      2026,
      ranepaSource,
      "РАНХиГС",
      "Требуется отдельный источник.",
    ),
    sourceUrl: ranepaSource,
    admissionsUrl: "https://www.ranepa.ru/bakalavriat/",
    trust: {
      dataYear: 2026,
      status: "verified",
      completeness: 80,
      // Повторная сверка с документами приёма 2026 года: места, квоты,
      // минимумы, стоимость и проходные совпали (9 декабря 2026).
      checkedAt: "2026-12-09T18:32:00Z",
      checkedBy: "Редакция Поступай",
      nextReviewAt: "2027-01-09T18:32:00Z",
      sourceName: "РАНХиГС",
      sourceDocumentTitle: "Перечень вступительных испытаний 2026",
      sourcePage: 1,
      sourceSection: ranepaSection,
      note: "Места, квоты, минимумы, стоимость и проходные баллы сверены с документами приёма 9 декабря 2026 года. Минимумы в карточке относятся к бюджетным местам. Этап зачисления в сводке проходных не указан.",
    },
    tags: ["ИТ", "Информационные системы"],
  }),
);

// Cards re-checked against the MSU documents and pages on the review date
// (data-sources/universities/msu/review-2026-12-09.json).
const mguTuitionReviews = new Map(
  mguFollowup.verified.map((row) => [row.slug, row] as const),
);
const mguReviewed: ReadonlySet<string> = new Set([
  ...mguReview.verified,
  ...mguTuitionReviews.keys(),
]);
const MGU_CHECKED = "2026-08-27T12:00:00.000Z";
const MGU_NEXT = "2026-09-27T12:00:00.000Z";
const mguMeta = {
  retrievedAt: MGU_CHECKED,
  checkedAt: MGU_CHECKED,
  nextReviewAt: MGU_NEXT,
};

mguCatalogPrograms.forEach((seed, index) => {
  const unknownNumber = (
    year: number,
    sourceUrl: string,
    sourceName: string,
    note: string,
  ) =>
    sourced<number>(null, year, "pending_review", sourceUrl, sourceName, {
      ...mguMeta,
      sourceKind: "pdf",
      note,
    });
  const title = getMguProgramTitle(seed.description);
  const details = getMguDetails(seed);
  const dvi = getMguDvi(seed);
  const scoreHistory = getMguProgramPassingHistory(seed)
    .filter(
      (record): record is typeof record & { score: number } =>
        record.score !== null,
    )
    .map((record) =>
      sourced(
        record.score,
        record.year,
        record.year === 2025 &&
          title === "Математика" &&
          seed.faculty === "Механико-математический факультет"
          ? "conflicting_sources"
          : "verified",
        record.sourceUrl,
        "МГУ имени М. В. Ломоносова",
        {
          ...mguMeta,
          sourceKind: "html",
          sourceSection: `${record.faculty} — ${record.program}`,
          note:
            record.year === 2025 &&
            title === "Математика" &&
            seed.faculty === "Механико-математический факультет"
              ? "Расхождение: сводка МГУ — 322; сайт мехмата — 324 (https://pk.math.msu.ru/abiturientam/speczialitet/prohodnye-bally-proshlyh-let/). Не использовать до сверки."
              : record.firstWaveScore !== null
                ? `Первая волна: ${record.firstWaveScore}; итоговый ориентир: ${record.score}.`
                : record.maxScore !== null
                  ? `Проходной балл указан из ${record.maxScore} возможных.`
                  : "Проходной балл на бюджетные места.",
        },
      ),
    );
  const latestScore = scoreHistory.find((point) => point.year === 2025);
  const catalogMeta = {
    ...mguMeta,
    sourceKind: "pdf" as const,
    sourceDocumentTitle:
      "Перечень направлений подготовки и контрольные цифры приёма МГУ в 2026 году",
    sourcePage: seed.page,
    sourceSection: `${seed.faculty} — ${seed.code}`,
  };
  const quota = (value: number | null, label: string) =>
    value === null
      ? unknownNumber(
          2026,
          MGU_CATALOG_SOURCE,
          "Центральная приёмная комиссия МГУ",
          `${label} не выделена отдельной строкой в плане приёма.`,
        )
      : sourced(
          value,
          2026,
          "verified",
          MGU_CATALOG_SOURCE,
          "Центральная приёмная комиссия МГУ",
          catalogMeta,
        );

  const mguSlug =
    seed.faculty === "Экономический факультет" && title === "Экономика"
      ? "mgu-economics"
      : `mgu-${seed.code.replaceAll(".", "-")}-${index + 1}`;
  const tuitionReview = mguTuitionReviews.get(mguSlug);
  if (
    tuitionReview &&
    (tuitionReview.extract.value !== details.tuition.value ||
      tuitionReview.extract.code !== seed.code ||
      tuitionReview.extract.faculty !== seed.faculty)
  )
    throw new Error("Несовпадение цены или программы МГУ " + mguSlug);
  programsBase.push(
    program({
      id:
        seed.faculty === "Экономический факультет" && title === "Экономика"
          ? "msu-economics"
          : `msu-${seed.code.replaceAll(".", "-")}-${index + 1}`,
      slug: mguSlug,
      universitySlug: "mgu",
      code: seed.code,
      title,
      level: getMguProgramLevel(seed.description),
      form: "Очная",
      duration: details.duration.value ?? "Срок уточняется",
      durationValue: details.duration,
      admissionsContact: details.contact,
      faculty: seed.faculty,
      campus: null,
      language: "Уточняется у факультета",
      subjects: getMguEgeSubjects(seed),
      examRequirements: getMguExamRequirements(seed),
      passingScore: latestScore?.value ?? null,
      passingScoreExamScale:
        getMguProgramPassingHistory(seed).find((record) => record.year === 2025)
          ?.maxScore ?? null,
      passingScoreValue:
        latestScore ??
        sourced<number>(
          null,
          2025,
          "pending_review",
          MGU_SCORE_ARCHIVE_SOURCE,
          "МГУ имени М. В. Ломоносова",
          {
            ...mguMeta,
            sourceSection: "Архив проходных баллов 2011–2025",
            note: "Для этой программы однозначное соответствие в архиве не найдено.",
          },
        ),
      passingHistory: scoreHistory,
      placesHistory:
        seed.budget === null
          ? []
          : [
              sourced(
                seed.budget,
                2026,
                "verified",
                MGU_CATALOG_SOURCE,
                "Центральная приёмная комиссия МГУ",
                catalogMeta,
              ),
            ],
      tuitionHistory: [],
      competitionHistory: [],
      minScore: null,
      budgetPlaces: seed.budget,
      budgetPlacesValue:
        seed.budget === null
          ? naNumber(
              2026,
              MGU_CATALOG_SOURCE,
              "Центральная приёмная комиссия МГУ",
            )
          : sourced(
              seed.budget,
              2026,
              "verified",
              MGU_CATALOG_SOURCE,
              "Центральная приёмная комиссия МГУ",
              catalogMeta,
            ),
      paidPlaces: seed.paid,
      paidPlacesValue:
        seed.paid === null
          ? naNumber(
              2026,
              MGU_CATALOG_SOURCE,
              "Центральная приёмная комиссия МГУ",
            )
          : sourced(
              seed.paid,
              2026,
              "verified",
              MGU_CATALOG_SOURCE,
              "Центральная приёмная комиссия МГУ",
              catalogMeta,
            ),
      tuition: details.tuition.value,
      tuitionValue: tuitionReview
        ? {
            ...details.tuition,
            sourceUrl: tuitionReview.sourceUrl,
            sourceSection: tuitionReview.sourceSection,
            checkedAt: mguFollowup.checkedAt,
            retrievedAt: mguFollowup.checkedAt,
            nextReviewAt: "2027-01-29T05:07:00Z",
          }
        : details.tuition,
      dvi,
      dviValue: dvi
        ? sourced(
            dvi,
            2026,
            "verified",
            MGU_CATALOG_SOURCE,
            "Центральная приёмная комиссия МГУ",
            catalogMeta,
          )
        : naString(
            2026,
            MGU_CATALOG_SOURCE,
            "Центральная приёмная комиссия МГУ",
          ),
      dviMax: mguFact(
        100,
        MGU_RULES_SOURCE,
        "Пункт 11 — стобалльная шкала вступительных испытаний",
        { sourcePage: 8 },
      ),
      dviMinimum: getMguDviMinimum(seed),
      individualAchievementsMax: mguFact(
        10,
        MGU_RULES_SOURCE,
        "Пункт 28 — общие индивидуальные достижения",
        {
          sourcePage: 21,
          note: "Общий конкурс; дополнительные целевые достижения учитываются только в целевой квоте.",
        },
      ),
      quotas: {
        special: quota(seed.specialQuota, "Особая квота"),
        separate: quota(seed.separateQuota, "Отдельная квота"),
        target: sourced<number>(
          null,
          2026,
          "pending_review",
          MGU_CATALOG_SOURCE,
          "Центральная приёмная комиссия МГУ",
          {
            ...catalogMeta,
            note: `В строках детализированной целевой квоты: ${seed.targetQuota ?? "не выделено"}. Общий размер целевой квоты требует отдельной сверки.`,
          },
        ),
        general: unknownNumber(
          2026,
          MGU_CATALOG_SOURCE,
          "Центральная приёмная комиссия МГУ",
          "Число мест общего конкурса не выводится арифметически из квот без отдельного подтверждения.",
        ),
      },
      hostel: sourced(
        true,
        2026,
        "verified",
        MGU_DORMITORY_SOURCE,
        "Объединённый студенческий комитет МГУ",
        {
          ...mguMeta,
          sourceSection: "Главное здание МГУ — Дом студента",
          note: mguDormitoryConditions.value ?? undefined,
        },
      ),
      militaryCenter: sourced(
        true,
        2026,
        "verified",
        MGU_MILITARY_SOURCE,
        "МГУ имени М. В. Ломоносова",
        {
          ...mguMeta,
          retrievedAt: "2026-09-08T00:00:00.000Z",
          checkedAt: "2026-09-08T00:00:00.000Z",
          sourceKind: "html",
          sourceSection: "Военный учебный центр",
          note: "Обучение доступно по отдельному конкурсному отбору.",
        },
      ),
      sourceUrl: MGU_CATALOG_SOURCE,
      admissionsUrl: "https://cpk.msu.ru/",
      trust: {
        dataYear: 2026,
        status: mguReviewed.has(mguSlug) ? "verified" : "pending_review",
        completeness: 0, // Calculated by program() from sourced fields.
        checkedAt: tuitionReview
          ? mguFollowup.checkedAt
          : mguReviewed.has(mguSlug)
            ? mguReview.checkedAt
            : MGU_REVIEW_DATE,
        checkedBy: "Редакция Поступай",
        nextReviewAt: tuitionReview
          ? "2027-01-29T05:07:00Z"
          : mguReviewed.has(mguSlug)
            ? "2027-01-09T19:15:00Z"
            : MGU_NEXT,
        sourceName: "Центральная приёмная комиссия МГУ",
        sourceDocumentTitle:
          "Перечень направлений подготовки и контрольные цифры приёма МГУ в 2026 году",
        sourcePage: seed.page,
        sourceSection: `${seed.faculty} — ${seed.code}`,
        note: tuitionReview
          ? "Места, квоты, испытания и архив проходных сверены 9 декабря 2026 года. Годовая стоимость проверена повторно 29 декабря по данным факультета."
          : mguReviewed.has(mguSlug)
            ? "Места, квоты, испытания, стоимость и архив проходных баллов сверены с документами ЦПК и страницами МГУ 9 декабря 2026 года; неизвестные значения остаются открытыми."
            : "План и минимумы кампании 2026 проверены. Стоимость, срок обучения и история подтверждаются отдельными источниками в каждой карточке; неизвестные значения остаются открытыми.",
      },
      tags: getMguProgramTags(seed),
    }),
  );
});

const reaSource =
  "https://www.rea.ru/~ed-program/c88bd4a72ab29c65152ad515b3d23beb";
const reaName = "РЭУ им. Г. В. Плеханова";
const reaAdmissions =
  "https://www.rea.ru/pk/entrant/bakalavriat-i-spetsialitet";
const reaDocs = "https://www.rea.ru/mnt/sveden/document/priemDocLink/";
const reaPlan = reaDocs + "03_bak_plan_Mos.pdf";
const reaReview = {
  checkedAt: "2026-12-07T21:49:11Z",
  retrievedAt: "2026-12-07T21:49:11Z",
  nextReviewAt: "2027-01-08",
};
const reaGroups: [string, string, [string, number][]][] = [
  ["social", "Обязательный предмет", [["Обществознание", 45]]],
  ["russian", "Обязательный предмет", [["Русский язык", 40]]],
  [
    "choice",
    "Один предмет по выбору",
    [
      ["Иностранный язык", 40],
      ["История", 40],
      ["Информатика", 46],
      ["Математика", 40],
    ],
  ],
];
const reaRequirements = reaGroups.map(([id, label, subjects]) => ({
  id,
  label,
  required: true,
  subjects: subjects.map(([subject]) => subject),
  minimum: sourced<number>(null, 2026, "not_applicable", reaPlan, reaName, {
    ...reaReview,
    sourcePage: 3,
    sourceSection: "Строка 22. Юриспруденция, очно, бюджетных мест нет.",
  }),
  paidSubjectMinimums: Object.fromEntries(
    subjects.map(([subject, value]) => [
      subject,
      sourced(
        value,
        2026,
        "verified",
        reaDocs + "03_bak_Pravila_priema_pril_03.pdf",
        reaName,
        {
          ...reaReview,
          sourceKind: "pdf",
          sourceSection: `Приложение 3. Москва, по договору, ${subject}.`,
        },
      ),
    ]),
  ),
}));
programsBase.push(
  program({
    id: "rea-international-law",
    slug: "rea-international-law",
    universitySlug: "rea",
    code: "40.03.01",
    title: "Международное право и сравнительное правоведение",
    level: "Бакалавриат",
    form: "Очная",
    duration: "4 года",
    faculty: "Высшая школа права",
    campus: "Москва",
    language: "Русский",
    subjects: [
      "Обществознание",
      "Русский язык",
      "Иностранный язык / Информатика / История / Математика",
    ],
    examRequirements: reaRequirements,
    passingScore: null,
    passingScoreValue: unknownNumber(
      2025,
      reaSource,
      "РЭУ им. Г. В. Плеханова",
      "На странице приведено старое значение 2022 года; оно не используется для кампании 2026.",
    ),
    passingHistory: [],
    placesHistory: [],
    tuitionHistory: [
      sourced(575_000, 2026, "verified", reaSource, "РЭУ им. Г. В. Плеханова", {
        sourceSection: "Стоимость обучения",
      }),
    ],
    competitionHistory: [],
    minScore: null,
    budgetPlaces: null,
    budgetPlacesValue: sourced<number>(
      null,
      2026,
      "not_published",
      reaSource,
      "РЭУ им. Г. В. Плеханова",
      { note: "Бюджетные места на странице программы не опубликованы." },
    ),
    paidPlaces: null,
    paidPlacesValue: sourced<number>(
      null,
      2026,
      "not_published",
      reaPlan,
      reaName,
      {
        ...reaReview,
        sourceKind: "pdf",
        sourcePage: 3,
        sourceSection: "План Москвы, строка 22",
        note: "152 платных места выделены суммарно на два очных профиля Высшей школы права. Отдельная численность для профиля не опубликована.",
      },
    ),
    tuition: 575_000,
    tuitionValue: sourced(
      575_000,
      2026,
      "verified",
      reaSource,
      "РЭУ им. Г. В. Плеханова",
      { sourceSection: "Стоимость обучения" },
    ),
    dvi: null,
    dviValue: naString(2026, reaSource, "РЭУ им. Г. В. Плеханова"),
    dviMax: naNumber(2026, reaSource, "РЭУ им. Г. В. Плеханова"),
    individualAchievementsMax: unknownNumber(
      2026,
      reaSource,
      "РЭУ им. Г. В. Плеханова",
      "Не указано на странице программы.",
    ),
    quotas: {
      special: unknownNumber(
        2026,
        reaSource,
        "РЭУ им. Г. В. Плеханова",
        "Не опубликовано для этой платной программы.",
      ),
      separate: unknownNumber(
        2026,
        reaSource,
        "РЭУ им. Г. В. Плеханова",
        "Не опубликовано для этой платной программы.",
      ),
      target: unknownNumber(
        2026,
        reaSource,
        "РЭУ им. Г. В. Плеханова",
        "Не опубликовано для этой платной программы.",
      ),
      general: unknownNumber(
        2026,
        reaSource,
        "РЭУ им. Г. В. Плеханова",
        "Не опубликовано для этой платной программы.",
      ),
    },
    hostel: unknownBoolean(
      2026,
      reaSource,
      "РЭУ им. Г. В. Плеханова",
      "Требуется отдельный источник.",
    ),
    militaryCenter: unknownBoolean(
      2026,
      reaSource,
      "РЭУ им. Г. В. Плеханова",
      "Требуется отдельный источник.",
    ),
    sourceUrl: reaSource,
    admissionsUrl: reaAdmissions,
    trust: {
      dataYear: 2026,
      status: "pending_review",
      completeness: 58,
      checkedAt: reaReview.checkedAt,
      checkedBy: "Редакция Поступай",
      nextReviewAt: reaReview.nextReviewAt,
      sourceName: "РЭУ им. Г. В. Плеханова",
      sourceSection:
        "40.03.01, Международное право и сравнительное правоведение",
      note: "Группы ЕГЭ и платные минимумы подтверждены приложениями 1 и 3. Приём по очной юриспруденции в 2026 году платный. Архив направления объединяет два профиля.",
    },
    tags: ["Право", "Международное право"],
  }),
);

const gpsPaidSource =
  "https://academygps.ru/admission-committee/platnaya-osnova/";
const gpsName = "Академия ГПС МЧС России";
const gpsReview = {
  checkedAt: "2026-12-07T23:30:25+00:00",
  retrievedAt: "2026-12-07T23:30:25+00:00",
  nextReviewAt: "2027-01-08",
};
const gpsPaidContests = [
  ["20.05.01", "Пожарная безопасность государства", "Очная", "5 лет", 1],
  ["20.05.01", "Пожарная безопасность государства", "Заочная", "6 лет", 2],
  [
    "20.03.01",
    "Техносферная безопасность · Пожарная безопасность",
    "Очная",
    "4 года",
    3,
  ],
  [
    "20.03.01",
    "Техносферная безопасность · Пожарная безопасность",
    "Заочная",
    "5 лет",
    4,
  ],
  [
    "40.05.03",
    "Судебная экспертиза · Инженерно-технические экспертизы",
    "Очная",
    "5 лет",
    6,
  ],
  ["38.03.04", "Управление пожарной безопасностью", "Очная", "4 года", 7],
] as const;

for (const [code, title, form, duration, examsRow] of gpsPaidContests) {
  const id = `academy-gps-${code.replaceAll(".", "-")}-${form === "Очная" ? "full-time" : "part-time"}`;
  const sourceSection = `Перечень вступительных испытаний, строка ${examsRow}, приём на платной основе`;
  const meta = { ...gpsReview, sourceSection };
  const unknown = sourced<number>(
    null,
    2026,
    "not_published",
    gpsPaidSource,
    gpsName,
    meta,
  );
  const outsideContest = sourced<number>(
    null,
    2026,
    "not_applicable",
    gpsPaidSource,
    gpsName,
    {
      ...meta,
      note: "Конкурс на места по договору. Условия ведомственного бюджета публикуются отдельно.",
    },
  );
  const expertise =
    code === gpsExpertise.extract.code && form === gpsExpertise.extract.form;
  const ege: [string, number][][] = expertise
    ? gpsExpertise.extract.groups.map((group) =>
        group.map(([subject, minimum]): [string, number] => [
          String(subject),
          Number(minimum),
        ]),
      )
    : code === "38.03.04"
      ? [[["Обществознание", 42]], [["Математика", 27]], [["Русский язык", 36]]]
      : [
          [["Математика", 27]],
          [
            ["Физика", 36],
            ["Информатика", 40],
          ],
          [["Русский язык", 36]],
        ];
  const examRequirements: ExamRequirement[] = ege.map((options, index) => ({
    id: `ege-${index + 1}`,
    label:
      options.length > 1 ? "Один предмет по выбору" : "Обязательный предмет",
    required: true,
    subjects: options.map(([subject]) => subject),
    minimum: outsideContest,
    subjectMinimums: {},
    paidSubjectMinimums: Object.fromEntries(
      options.map(([subject, minimum]) => [
        subject,
        sourced(
          minimum,
          2026,
          "verified",
          expertise ? gpsExpertise.sourceUrl : gpsPaidSource,
          gpsName,
          expertise
            ? {
                ...meta,
                sourceKind: "pdf",
                sourceSection: gpsExpertise.locator,
                sourceDocumentTitle: gpsExpertise.documentTitle,
                sourcePage: 33,
                retrievedAt: gpsExpertise.checkedAt,
                checkedAt: gpsExpertise.checkedAt,
              }
            : meta,
        ),
      ]),
    ),
  }));
  programsBase.push(
    program({
      id,
      slug: id,
      universitySlug: "academy-gps",
      nextIntake: gpsPaidIntake(code, form),
      code,
      title,
      level: code.includes(".05.") ? "Специалитет" : "Бакалавриат",
      form,
      duration,
      faculty: "Институт управления и комплексной безопасности",
      campus: "Москва",
      language: "Русский",
      subjects: examRequirements.map((group) => group.subjects.join(" / ")),
      examRequirements,
      passingScore: null,
      passingScoreValue: outsideContest,
      passingHistory: [],
      paidPassingHistory: [],
      placesHistory: [],
      tuitionHistory: [],
      competitionHistory: [],
      minScore: null,
      budgetPlaces: null,
      budgetPlacesValue: outsideContest,
      paidPlaces: null,
      paidPlacesValue: unknown,
      tuition: null,
      tuitionValue: unknown,
      dvi: null,
      dviValue: sourced<string>(
        null,
        2026,
        "not_applicable",
        gpsPaidSource,
        gpsName,
        meta,
      ),
      dviMax: outsideContest,
      individualAchievementsMax: unknown,
      quotas: {
        special: outsideContest,
        separate: outsideContest,
        target: outsideContest,
        general: outsideContest,
      },
      hostel: sourced(false, 2026, "verified", gpsPaidSource, gpsName, {
        ...gpsReview,
        sourceSection: "Информация о наличии общежития для платного обучения",
      }),
      militaryCenter: sourced<boolean>(
        null,
        2026,
        "not_published",
        gpsPaidSource,
        gpsName,
        meta,
      ),
      sourceUrl: gpsPaidSource,
      admissionsUrl: "https://academygps.ru/admission-committee/",
      trust: {
        checkedAt: gpsReview.checkedAt,
        nextReviewAt: gpsReview.nextReviewAt,
        dataYear: 2026,
        status: "pending_review",
        completeness: 0,
        checkedBy: "Редакция Поступай",
        sourceName: gpsName,
        sourceSection,
        note: "Платный конкурс 2026 года. Для поступающих на базе СПО действуют отдельные профильные испытания. Правила 2027 опубликованы на сайте Академии.",
      },
      tags: ["Платный приём"],
    }),
  );
}

const glazunovSource = "https://glazunov-academy.ru/abitur/bachelor/";
const glazunovName = "РАЖВиЗ Ильи Глазунова";
const glazunovReview = {
  checkedAt: "2026-12-07T23:36:50+00:00",
  retrievedAt: "2026-12-07T23:36:50+00:00",
  nextReviewAt: "2027-01-08",
};
const glazunovContests = [
  {
    key: "architecture",
    code: "07.03.01",
    title: "Архитектура",
    duration: "5 лет",
    faculty: "Факультет архитектуры",
    subjects: ["Математика", "Русский язык"],
    exams: [
      "Живопись, рисунок: архитектор",
      "История мировой художественной культуры",
      "Общая профессиональная подготовка архитекторов",
    ],
    scope:
      "Общий конкурс для архитектурного и реставрационного проектирования.",
  },
  {
    key: "art-history",
    code: "50.03.04",
    title: "Теория и история искусств",
    duration: "4 года",
    faculty: "Факультет искусствоведения",
    subjects: ["История", "Литература", "Русский язык"],
    exams: [],
    scope: "Москва, очный конкурс бакалавриата.",
  },
  {
    key: "painting",
    code: "54.05.02",
    title: "Живопись · художник-живописец",
    duration: "6 лет",
    faculty: "Факультет живописи",
    subjects: ["Литература", "Русский язык"],
    exams: [
      "Живопись, рисунок, композиция: художник-живописец",
      "Коллоквиум: художник-живописец",
      "Общая профессиональная подготовка художников-живописцев",
    ],
    scope: "Специализация «Станковая живопись».",
  },
  {
    key: "painting-restoration",
    code: "54.05.02",
    title: "Живопись · художник-реставратор",
    duration: "6 лет",
    faculty: "Факультет реставрации живописи",
    subjects: ["Литература", "Русский язык"],
    exams: [
      "Живопись, рисунок: художник-реставратор",
      "Коллоквиум: художник-реставратор",
      "Общая профессиональная подготовка художников-реставраторов",
    ],
    scope: "Общий конкурс для станковой масляной и темперной живописи.",
  },
  {
    key: "sculpture",
    code: "54.05.04",
    title: "Скульптура",
    duration: "6 лет",
    faculty: "Факультет скульптуры",
    subjects: ["Литература", "Русский язык"],
    exams: [
      "Скульптура, рисунок, композиция: художник-скульптор",
      "Коллоквиум: художник-скульптор",
      "Общая профессиональная подготовка художников-скульпторов",
    ],
    scope: "Москва, очный конкурс специалитета.",
  },
];

type ReviewedContestGroup = {
  key: string;
  code: string;
  title: string;
  duration: string;
  faculty: string | null;
  subjects: string[];
  egeOptions?: [string, number][][];
  exams: string[];
  scope: string;
};

const reviewedContestSources: {
  universitySlug: string;
  sourceUrl: string;
  admissionsUrl: string;
  sourceName: string;
  review: { checkedAt: string; retrievedAt: string; nextReviewAt: string };
  creativeMinimum: number | null;
  paidOnly?: boolean;
  commonMinimumSource?: string;
  groups: ReviewedContestGroup[];
}[] = [
  {
    universitySlug: "vavt",
    sourceUrl:
      "https://www.vavt.ru/condition/bakalavriat/vstupitelnye-ispytaniya/perechen-s-ukazaniem-prioritetnosti/",
    admissionsUrl: "https://www.vavt.ru/condition/bakalavriat/",
    sourceName: "ВАВТ",
    review: {
      checkedAt: "2026-12-08T00:08:00Z",
      retrievedAt: "2026-12-08T00:08:00Z",
      nextReviewAt: "2027-01-08",
    },
    creativeMinimum: null,
    commonMinimumSource:
      "https://www.vavt.ru/upload/iblock/048/4udubx5eirp7zjb756n5i4s1w41oqdem/PRAVILA-PRIEMA-2026_2027.pdf",
    groups: [
      {
        key: "digital-marketing",
        code: "09.03.02",
        title:
          "Цифровой маркетинг и аналитика международной электронной торговли",
        duration: "Уточняется",
        faculty: "Факультет внешнеторгового менеджмента",
        subjects: [],
        egeOptions: [
          [["Математика", 50]],
          [["Информатика", 50]],
          [["Русский язык", 55]],
        ],
        exams: [],
        scope:
          "Очный конкурс 2026 года. Перечень ЕГЭ для поступающих на базе среднего общего образования.",
      },
      {
        key: "management-it",
        code: "38.03.02",
        title: "Информационные технологии в управлении",
        duration: "4 года",
        faculty: "Факультет внешнеторгового менеджмента",
        subjects: [],
        egeOptions: [
          [["Математика", 50]],
          [
            ["Иностранный язык", 55],
            ["Информатика", 50],
            ["История", 50],
            ["Обществознание", 50],
          ],
          [["Русский язык", 55]],
        ],
        exams: [],
        scope:
          "Очный конкурс 2026 года. Перечень ЕГЭ для поступающих на базе среднего общего образования.",
      },
      {
        key: "international-projects",
        code: "38.03.04",
        title: "Управление международной проектной деятельностью",
        duration: "4 года",
        faculty: "Факультет внешнеторгового менеджмента",
        subjects: [],
        egeOptions: [
          [["Обществознание", 50]],
          [
            ["Иностранный язык", 55],
            ["История", 50],
            ["Математика", 50],
          ],
          [["Русский язык", 55]],
        ],
        exams: [],
        scope:
          "Очный конкурс 2026 года. Перечень ЕГЭ для поступающих на базе среднего общего образования.",
      },
    ],
  },
  {
    universitySlug: "glazunov",
    sourceUrl: glazunovSource,
    admissionsUrl: glazunovSource,
    sourceName: glazunovName,
    review: glazunovReview,
    creativeMinimum: 31,
    groups: glazunovContests,
  },
  {
    universitySlug: "andriaka",
    sourceUrl:
      "https://academy-andriaka.ru/abitur/spetsialitet/vstupitelnye-ispytaniya-dopolnitelnye-vstupitelnye-ispytaniya/",
    admissionsUrl:
      "https://academy-andriaka.ru/abitur/spetsialitet/obshhaya-informatsiya-dlya-abiturientov/",
    sourceName: "Академия Сергея Андрияки",
    review: {
      checkedAt: "2026-12-07T23:44:17+00:00",
      retrievedAt: "2026-12-07T23:44:17+00:00",
      nextReviewAt: "2027-01-08",
    },
    creativeMinimum: 58,
    groups: [
      {
        key: "fine-arts",
        code: "54.05.05",
        title: "Живопись и изящные искусства",
        duration: "6 лет",
        faculty: "Департамент высшего образования",
        subjects: ["Литература", "Русский язык"],
        exams: ["Рисунок", "Живопись", "Композиция на заданную тему"],
        scope:
          "Очный конкурс 2026 года. Для поступающих на базе профильного СПО предусмотрены внутренние испытания.",
      },
    ],
  },
  {
    universitySlug: "moscow-110186",
    sourceUrl: "https://www.amp1996.ru/abitur/bachelor/",
    admissionsUrl: "https://www.amp1996.ru/abitur/bachelor/",
    sourceName: "Академия управления и производства",
    review: {
      checkedAt: "2026-12-07T23:50:32+00:00",
      retrievedAt: "2026-12-07T23:50:32+00:00",
      nextReviewAt: "2027-01-08",
    },
    creativeMinimum: null,
    paidOnly: true,
    groups: [
      {
        key: "09-03-02-full-time",
        code: "09.03.02",
        title: "Программно-аппаратные комплексы",
        duration: "4 года",
        faculty: null,
        subjects: [],
        egeOptions: [
          [["Русский язык", 36]],
          [["Математика", 27]],
          [
            ["Информатика", 40],
            ["Физика", 36],
          ],
        ],
        exams: [],
        scope:
          "Очный платный конкурс 2026 года. Приказ о стоимости устанавливает цену за семестр. Для поступающих на базе СПО и ВО действуют отдельные условия.",
      },
      {
        key: "13-03-02-full-time",
        code: "13.03.02",
        title: "Электрические станции и подстанции",
        duration: "4 года",
        faculty: null,
        subjects: [],
        egeOptions: [
          [["Русский язык", 36]],
          [["Физика", 36]],
          [
            ["Информатика", 40],
            ["Математика", 27],
          ],
        ],
        exams: [],
        scope:
          "Очный платный конкурс 2026 года. Приказ о стоимости устанавливает цену за семестр. Для поступающих на базе СПО и ВО действуют отдельные условия.",
      },
      {
        key: "38-03-02-full-time",
        code: "38.03.02",
        title: "Менеджмент организации",
        duration: "4 года",
        faculty: null,
        subjects: [],
        egeOptions: [
          [["Русский язык", 36]],
          [["Математика", 27]],
          [
            ["Иностранный язык", 22],
            ["Информатика", 40],
            ["История", 32],
            ["Обществознание", 42],
          ],
        ],
        exams: [],
        scope:
          "Очный платный конкурс 2026 года. Приказ о стоимости устанавливает цену за семестр. Для поступающих на базе СПО и ВО действуют отдельные условия.",
      },
      {
        key: "40-03-01-full-time",
        code: "40.03.01",
        title: "Гражданское право и процесс",
        duration: "4 года",
        faculty: null,
        subjects: [],
        egeOptions: [
          [["Русский язык", 36]],
          [["Обществознание", 42]],
          [
            ["Иностранный язык", 22],
            ["Информатика", 40],
            ["История", 32],
            ["Математика", 27],
          ],
        ],
        exams: [],
        scope:
          "Очный платный конкурс 2026 года. Приказ о стоимости устанавливает цену за семестр. Для поступающих на базе СПО и ВО действуют отдельные условия.",
      },
      {
        key: "44-03-01-full-time",
        code: "44.03.01",
        title: "Начальное образование",
        duration: "4 года",
        faculty: null,
        subjects: [],
        egeOptions: [
          [["Русский язык", 36]],
          [["Обществознание", 42]],
          [
            ["Биология", 36],
            ["География", 37],
            ["Иностранный язык", 22],
            ["Информатика", 40],
            ["История", 32],
            ["Математика", 27],
            ["Физика", 36],
          ],
        ],
        exams: [],
        scope:
          "Очный платный конкурс 2026 года. Приказ о стоимости устанавливает цену за семестр. Для поступающих на базе СПО и ВО действуют отдельные условия.",
      },
    ],
  },
];

for (const {
  universitySlug,
  sourceUrl,
  admissionsUrl,
  sourceName,
  review,
  creativeMinimum,
  paidOnly,
  commonMinimumSource,
  groups,
} of reviewedContestSources) {
  for (const group of groups) {
    const id = `${universitySlug}-${group.key}`;
    const sourceSection = `Перечень вступительных испытаний 2026, ${group.code} · ${group.title}`;
    const meta = { ...review, sourceSection };
    const unknown = sourced<number>(
      null,
      2026,
      "not_published",
      sourceUrl,
      sourceName,
      meta,
    );
    const individualAchievementsMax = sourced<number>(
      null,
      2026,
      "pending_review",
      sourceUrl,
      sourceName,
      meta,
    );
    const minimum = sourced(40, 2026, "verified", sourceUrl, sourceName, meta);
    const additionalExams =
      creativeMinimum === null
        ? []
        : group.exams.map((title, index) => ({
            id: `academy-exam-${index + 1}`,
            title: sourced(
              title,
              2026,
              "verified",
              sourceUrl,
              sourceName,
              meta,
            ),
            minimum: sourced(
              creativeMinimum,
              2026,
              "verified",
              sourceUrl,
              sourceName,
              meta,
            ),
            maximum: sourced(
              100,
              2026,
              "verified",
              sourceUrl,
              sourceName,
              meta,
            ),
          }));

    const egeOptions =
      group.egeOptions ??
      group.subjects.map((subject): [string, number][] => [[subject, 40]]);
    const examRequirements: ExamRequirement[] = egeOptions.map(
      (options, index) => {
        const minima = Object.fromEntries(
          options.map(([subject, value]) => [
            subject,
            sourced(
              value,
              2026,
              "verified",
              commonMinimumSource ?? sourceUrl,
              sourceName,
              commonMinimumSource
                ? { ...meta, sourceSection: "Правила приёма 2026/27, п. 41" }
                : meta,
            ),
          ]),
        );
        return {
          id: `ege-${index + 1}`,
          label:
            options.length > 1
              ? "Один предмет по выбору"
              : "Обязательный предмет",
          required: true,
          subjects: options.map(([subject]) => subject),
          minimum: paidOnly
            ? unknown
            : commonMinimumSource
              ? Object.values(minima).reduce((lowest, point) =>
                  (point.value ?? Infinity) < (lowest.value ?? Infinity)
                    ? point
                    : lowest,
                )
              : minimum,
          subjectMinimums: commonMinimumSource ? minima : undefined,
          paidSubjectMinimums: minima,
        };
      },
    );
    programsBase.push(
      program({
        id,
        slug: id,
        universitySlug,
        code: group.code,
        title: group.title,
        level: group.code.includes(".05.") ? "Специалитет" : "Бакалавриат",
        form: "Очная",
        duration: group.duration,
        faculty: group.faculty,
        campus: "Москва",
        language: "Русский",
        subjects: examRequirements.map((group) => group.subjects.join(" / ")),
        examRequirements,
        passingScore: null,
        passingScoreValue: unknown,
        passingHistory: [],
        paidPassingHistory: [],
        placesHistory: [],
        tuitionHistory: [],
        competitionHistory: [],
        minScore: null,
        budgetPlaces: null,
        budgetPlacesValue: unknown,
        paidPlaces: null,
        paidPlacesValue: unknown,
        tuition: null,
        tuitionValue: unknown,
        dvi: additionalExams[0]?.title.value ?? null,
        dviValue:
          additionalExams[0]?.title ??
          sourced<string>(
            null,
            2026,
            "not_applicable",
            sourceUrl,
            sourceName,
            meta,
          ),
        dviMax: additionalExams[0]?.maximum ?? unknown,
        additionalExams: additionalExams.length ? additionalExams : undefined,
        individualAchievementsMax,
        quotas: {
          special: unknown,
          separate: unknown,
          target: unknown,
          general: unknown,
        },
        hostel: sourced<boolean>(
          null,
          2026,
          "not_published",
          sourceUrl,
          sourceName,
          meta,
        ),
        militaryCenter: sourced<boolean>(
          null,
          2026,
          "not_published",
          sourceUrl,
          sourceName,
          meta,
        ),
        sourceUrl,
        admissionsUrl,
        trust: {
          checkedAt: review.checkedAt,
          nextReviewAt: review.nextReviewAt,
          dataYear: 2026,
          status: "pending_review",
          completeness: 0,
          checkedBy: "Редакция Поступай",
          sourceName,
          sourceSection,
          note: group.scope,
        },
        tags: paidOnly
          ? ["Платный приём"]
          : universitySlug === "vavt"
            ? []
            : ["Искусство"],
      }),
    );
  }
}

for (const seed of expandedPrograms) {
  const university = universities.find(
    (item) => item.slug === seed.universitySlug,
  )!;
  const sourceName = seed.sourceName;
  const sourceUrl = seed.sourceUrl;
  programsBase.push(
    program({
      id: seed.id,
      slug: seed.id,
      universitySlug: seed.universitySlug,
      code: seed.code,
      title: seed.title,
      level: seed.level ?? "Бакалавриат",
      form: seed.form ?? "Очная",
      duration: seed.duration ?? "4 года",
      faculty: seed.faculty ?? null,
      campus: university.city,
      language: "Русский",
      subjects: seed.subjects ?? [],
      examRequirements: [],
      passingScore: null,
      passingScoreValue: unknownNumber(
        2026,
        sourceUrl,
        sourceName,
        "Исторический проходной балл не подтверждён в источнике перечня программ.",
      ),
      passingHistory: [],
      placesHistory: [],
      tuitionHistory: [],
      competitionHistory: [],
      minScore: null,
      budgetPlaces: null,
      budgetPlacesValue: unknownNumber(
        2026,
        sourceUrl,
        sourceName,
        "Места проверяются по отдельному документу приёмной кампании.",
      ),
      paidPlaces: null,
      paidPlacesValue: unknownNumber(
        2026,
        sourceUrl,
        sourceName,
        "Платные места проверяются по отдельному документу.",
      ),
      tuition: null,
      tuitionValue: unknownNumber(
        2026,
        sourceUrl,
        sourceName,
        "Стоимость не публикуется без проверки отдельного приказа.",
      ),
      dvi: null,
      dviValue: sourced<string>(
        null,
        2026,
        "pending_review",
        sourceUrl,
        sourceName,
        { note: "Наличие ДВИ требует проверки по конкурсной группе." },
      ),
      dviMax: unknownNumber(2026, sourceUrl, sourceName, "Требует проверки."),
      individualAchievementsMax: unknownNumber(
        2026,
        sourceUrl,
        sourceName,
        "Требует проверки правил приёма.",
      ),
      quotas: {
        special: unknownNumber(
          2026,
          sourceUrl,
          sourceName,
          "Требует проверки.",
        ),
        separate: unknownNumber(
          2026,
          sourceUrl,
          sourceName,
          "Требует проверки.",
        ),
        target: unknownNumber(2026, sourceUrl, sourceName, "Требует проверки."),
        general: unknownNumber(
          2026,
          sourceUrl,
          sourceName,
          "Требует проверки.",
        ),
      },
      hostel: unknownBoolean(
        2026,
        university.factsSourceUrl ?? sourceUrl,
        sourceName,
        "Условия предоставления проверяются отдельно.",
      ),
      militaryCenter:
        university.militaryCenter === null
          ? unknownBoolean(
              2026,
              sourceUrl,
              sourceName,
              "Официальное подтверждение не найдено.",
            )
          : sourced(
              university.militaryCenter,
              2026,
              "verified",
              university.militaryCenterSourceUrl ?? university.website,
              sourceName,
            ),
      sourceUrl,
      admissionsUrl: university.admissionsUrl ?? sourceUrl,
      trust: {
        dataYear: 2026,
        status: "pending_review",
        completeness: 28,
        checkedAt: CHECKED,
        checkedBy: "Редакция Поступай",
        nextReviewAt: NEXT,
        sourceName,
        sourceSection: `${seed.code} — ${seed.title}`,
        note: "Код и название найдены в официальном перечне; места, стоимость, испытания и проходные баллы ещё не опубликованы как проверенные.",
      },
      tags: seed.tags,
    }),
  );
}

const militaryCenterSources: Partial<Record<string, string>> = {
  mai: "https://priem.mai.ru/base/offers/programs-vuc/",
  mpei: "https://vuc.mpei.ru/about/Pages/default.aspx",
  mephi: mephiMilitarySource,
};

// A card replaced by a fuller package card of the same group is not published.
export const programs = programsBase
  .filter((item) => !supersededProgramSlugs.has(item.slug))
  .map((item) => {
    const sourceUrl = militaryCenterSources[item.universitySlug];
    if (!sourceUrl || item.militaryCenter.value === true) return item;
    return {
      ...item,
      militaryCenter: sourced(
        true,
        2026,
        "verified",
        sourceUrl,
        `Военный учебный центр ${item.universityShort}`,
        {
          note: "Наличие ВУЦ подтверждено официальной страницей; доступ зависит от формы обучения и конкурсного отбора.",
        },
      ),
    };
  });

export const formatPrice = (value: number | null) =>
  value === null
    ? "не опубликовано"
    : `${new Intl.NumberFormat("ru-RU").format(value)} ₽/год`;
export const getUniversity = (slug: string) =>
  universities.find((item) => item.slug === slug);
export const getProgram = (slug: string) =>
  programs.find((item) => item.slug === slug);
