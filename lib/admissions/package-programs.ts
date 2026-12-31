import { nextIntakeSchema, type NextIntake } from "./next-intake";
import type { Program } from "@/lib/data";
import type {
  DataStatus,
  ExamRequirement,
  HistoricalPoint,
  SourceKind,
  SourcedValue,
} from "@/lib/admissions/types";
import itmo from "@/data-sources/release/2026-12/evidence/2026-12-09-itmo-admissions.json";
import mipt from "@/data-sources/release/2026-12/evidence/2026-12-09-mipt-admissions.json";
import ranepa from "@/data-sources/release/2026-12/evidence/2026-12-09-ranepa-admissions.json";
import rea from "@/data-sources/release/2026-12/evidence/2026-12-09-rea-admissions.json";
import spbu from "@/data-sources/release/2026-12/evidence/2026-12-09-spbu-admissions.json";
import vgik from "@/data-sources/release/2026-12/evidence/2026-12-16-vgik-admissions.json";
import raikin from "@/data-sources/release/2026-12/evidence/2026-12-16-raikin-admissions.json";
import vshu from "@/data-sources/release/2026-12/evidence/2026-12-16-moscow-2003-admissions.json";
import gitis from "@/data-sources/release/2026-12/evidence/2026-12-16-gitis-admissions.json";
import humanities from "@/data-sources/release/2026-12/evidence/2026-12-16-moscow-110188-admissions.json";
import iotgn from "@/data-sources/release/2026-12/evidence/2026-12-17-moscow-120266-admissions.json";
import orun from "@/data-sources/release/2026-12/evidence/2026-12-17-moscow-1882-admissions.json";
import madi from "@/data-sources/release/2026-12/evidence/2026-12-17-madi-admissions.json";
import surikov from "@/data-sources/release/2026-12/evidence/2026-12-29-surikov-admissions.json";
import stankin from "@/data-sources/release/2026-12/evidence/2026-12-29-stankin-admissions.json";
import bmstu from "@/data-sources/release/2026-12/evidence/2026-12-29-bmstu-admissions.json";
import bmstuMytishchi from "@/data-sources/release/2026-12/evidence/2026-12-29-russia-14014199-admissions.json";
import bmstuKaluga from "@/data-sources/release/2026-12/evidence/2026-12-29-russia-10000479-admissions.json";
import mgeu from "@/data-sources/release/2026-12/evidence/2026-12-29-mgeu-admissions.json";
import ostankino from "@/data-sources/release/2026-12/evidence/2026-12-29-moscow-666669570-admissions.json";
import mabiu from "@/data-sources/release/2026-12/evidence/2026-12-29-moscow-110295-admissions.json";
import fa from "@/data-sources/release/2026-12/evidence/2026-12-29-fa-admissions.json";
import { faBranchPackages } from "@/data-sources/universities/fa/branch-packages";
import { rgsuBranchPackages } from "@/data-sources/universities/rgsu/branch-packages";
import mma from "@/data-sources/release/2026-12/evidence/2026-12-29-mma-admissions.json";
import rgsu from "@/data-sources/release/2026-12/evidence/2026-12-29-rgsu-admissions.json";
import stroganov from "@/data-sources/release/2026-12/evidence/2026-12-29-stroganov-admissions.json";
import tech from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-242-admissions.json";
import kiu from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-2064-admissions.json";
import guap from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-243-admissions.json";
import bgpu from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-21-admissions.json";
import vet from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-1714-admissions.json";
import rostov from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-1794-admissions.json";
import nngu from "@/data-sources/release/2026-12/evidence/2026-12-31-russia-170-admissions.json";
import nnsatu from "@/data-sources/release/2026-12/evidence/2026-12-31-russia-1778-admissions.json";
import lunn from "@/data-sources/release/2026-12/evidence/2026-12-31-russia-167-admissions.json";
import forest from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-232-admissions.json";
import kino from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-1738-admissions.json";
import miit from "@/data-sources/release/2026-12/evidence/2026-12-29-miit-admissions.json";

/**
 * Program cards built from admissions evidence packages of one common layout
 * (schemaVersion 2). A package lists the official sources with their hashes
 * and, for every competition group, the published values with the source and
 * the place in it. The loader copies values only: a number the university has
 * not published stays null with the note from the package.
 */
export type PackageSource = {
  url: string;
  sourceYear?: number | null;
  kind: string;
  title: string;
  retrievedAt: string;
  sha256: string;
};

export type PackageValue<T> = {
  value: T | null;
  source: string;
  locator: string;
  note?: string;
};

export type PackageExam = {
  subjects: string[];
  foreignLanguages?: string[];
  /** One minimum per subject, in the same order; null when not published. */
  minima: (number | null)[];
  /** Minimums for paid places, when the university sets them separately. */
  paidMinima?: (number | null)[];
  source: string;
  locator: string;
  /** The source of the minimums when it differs from the list of exams. */
  minimaSource?: string;
  minimaLocator?: string;
  note?: string;
};

export type PackagePassing = {
  year: number;
  /** "budget" or "paid". */
  funding: string;
  value: number | null;
  source: string;
  locator: string;
  /** Sum of the maximum exam scores the published number is measured on. */
  examScale?: number;
  /** Set when official sources disagree; the value is then not shown as reviewed. */
  status?: string;
  note?: string;
};

export type PackageProgram = {
  slug: string;
  code: string;
  title: string;
  level: string;
  form: string;
  campus: string;
  duration: string | null;
  faculty: string | null;
  language: string;
  programUrl?: string | null;
  exams: PackageExam[];
  additionalExams?: {
    title: string;
    minimum: number | null;
    paidMinimum?: number | null;
    paidLocator?: string;
    maximum: number | null;
    source: string;
    locator: string;
  }[];
  budgetPlaces: PackageValue<number> & { notApplicable?: boolean };
  paidPlaces: PackageValue<number> & { notApplicable?: boolean };
  quotas?: Partial<
    Record<"special" | "separate" | "target" | "general", PackageValue<number>>
  >;
  tuition: PackageValue<number>;
  achievementsMax?: PackageValue<number>;
  passing: PackagePassing[];
  nextIntake?: unknown;
  review: { status: string; note: string };
  tags: string[];
  /** Slugs of earlier, less complete cards of the same competition group. */
  replaces?: string[];
};

export type ProgramsPackage = {
  schemaVersion: number;
  universitySlug: string;
  year: number;
  checkedAt: string;
  sourceName: string;
  admissionsUrl: string;
  documentTitle: string;
  scope: string;
  sources: Record<string, PackageSource>;
  programs: PackageProgram[];
  issues: string[];
};

type ProgramInput = Omit<
  Program,
  "university" | "universityShort" | "previousScores" | "verified" | "updatedAt"
>;

export const programPackages: ProgramsPackage[] = [
  itmo,
  spbu,
  mipt,
  ranepa,
  rea,
  vgik,
  raikin,
  vshu,
  gitis,
  humanities,
  iotgn,
  orun,
  madi,
  surikov,
  stankin,
  bmstu,
  bmstuMytishchi,
  bmstuKaluga,
  mgeu,
  ostankino,
  mabiu,
  fa,
  ...faBranchPackages,
  mma,
  rgsu,
  ...rgsuBranchPackages,
  stroganov,
  miit,
  kino,
  tech,
  kiu,
  guap,
  bgpu,
  vet,
  rostov,
  nngu,
  nnsatu,
  lunn,
  forest,
];

/** Earlier cards that a package card replaces; they are not published. */
export const supersededProgramSlugs: ReadonlySet<string> = new Set(
  programPackages.flatMap((pkg) =>
    pkg.programs.flatMap((row) => row.replaces ?? []),
  ),
);

function nextMonth(checkedAt: string): string {
  const date = new Date(checkedAt);
  date.setUTCMonth(date.getUTCMonth() + 1);
  return date.toISOString();
}

export function packagePrograms(pkg: ProgramsPackage): ProgramInput[] {
  if (pkg.schemaVersion !== 2)
    throw new Error(`Неизвестная версия пакета: ${pkg.universitySlug}`);
  const fact = <T>(
    value: T | null,
    sourceId: string,
    section: string,
    options: { year?: number; status?: DataStatus; note?: string } = {},
  ): SourcedValue<T> => {
    const source = pkg.sources[sourceId];
    if (!source)
      throw new Error(`Нет источника ${sourceId}: ${pkg.universitySlug}`);
    return {
      value,
      year: options.year ?? pkg.year,
      status: options.status ?? (value === null ? "not_published" : "verified"),
      sourceKind: source.kind as SourceKind,
      sourceUrl: source.url,
      sourceName: pkg.sourceName,
      sourceDocumentTitle: source.title,
      sourceSection: section,
      retrievedAt: source.retrievedAt,
      checkedAt: pkg.checkedAt,
      checkedBy: "Редакция Поступай",
      note: options.note,
    };
  };
  const published = <T>(
    field: PackageValue<T>,
    options: { status?: DataStatus } = {},
  ) =>
    fact(field.value, field.source, field.locator, {
      ...options,
      note: field.note,
    });

  return pkg.programs.map((row) => {
    const nextIntake =
      row.nextIntake === undefined
        ? undefined
        : nextIntakeSchema.parse(row.nextIntake);
    const publishedSource = (source: NextIntake["source"], year?: number) =>
      Object.values(pkg.sources).some(
        (src) =>
          (year === undefined || src.sourceYear === year) &&
          src.url === source.url &&
          src.sha256 === source.sha256 &&
          src.retrievedAt === source.checkedAt,
      );
    if (
      nextIntake &&
      (nextIntake.year <= pkg.year ||
        !publishedSource(nextIntake.source) ||
        (nextIntake.achievements &&
          !publishedSource(nextIntake.achievements.source, nextIntake.year)))
    ) {
      throw new Error("Не подтверждён источник следующей кампании " + row.slug);
    }
    const passing = (funding: "budget" | "paid"): HistoricalPoint[] =>
      row.passing
        .filter((point) => point.funding === funding)
        .sort((a, b) => a.year - b.year)
        .map((point) => ({
          ...fact(point.value, point.source, point.locator, {
            year: point.year,
            status: point.status as DataStatus | undefined,
            note: point.note,
          }),
          ...(point.examScale ? { examScale: point.examScale } : {}),
        }));
    const passingHistory = passing("budget");
    const paidPassingHistory = passing("paid");
    // The reference year may carry a published note instead of a number
    // (for example, all places taken without exams): it is kept as is.
    const reference = row.passing.find(
      (point) => point.funding === "budget" && point.year === pkg.year - 1,
    );
    const first = row.exams[0];
    const passingScoreValue = reference
      ? passingHistory.find((point) => point.year === reference.year)!
      : fact<number>(
          null,
          first?.source ?? row.tuition.source,
          `${row.code} ${row.title}`,
          {
            year: pkg.year - 1,
            note: `Проходной балл на бюджет за ${pkg.year - 1} год по этой конкурсной группе вуз не опубликовал.`,
          },
        );
    const examRequirements: ExamRequirement[] = row.exams.map((exam, index) => {
      const minimum = (value: number | null) =>
        fact(
          value,
          exam.minimaSource ?? exam.source,
          exam.minimaLocator ?? exam.locator,
          { note: exam.note },
        );
      const known = exam.minima.filter(
        (value): value is number => value !== null,
      );
      return {
        id: `${row.slug}-exam-${index + 1}`,
        // The page adds «один предмет по выбору» to a group of several subjects.
        label: `Испытание ${index + 1}`,
        subjects: exam.subjects,
        ...(exam.foreignLanguages
          ? { foreignLanguages: exam.foreignLanguages }
          : {}),
        minimum: minimum(
          known.length === exam.minima.length ? Math.min(...known) : null,
        ),
        ...(new Set(exam.minima).size > 1
          ? {
              subjectMinimums: Object.fromEntries(
                exam.subjects.map((subject, subjectIndex) => [
                  subject,
                  minimum(exam.minima[subjectIndex]),
                ]),
              ),
            }
          : {}),
        ...(exam.paidMinima
          ? {
              paidSubjectMinimums: Object.fromEntries(
                exam.subjects.map((subject, subjectIndex) => [
                  subject,
                  minimum(exam.paidMinima![subjectIndex]),
                ]),
              ),
            }
          : {}),
        required: true,
      };
    });
    const additionalExams = (row.additionalExams ?? []).map((exam, index) => ({
      id: `${row.slug}-additional-${index + 1}`,
      title: fact(exam.title, exam.source, exam.locator),
      minimum: fact(exam.minimum, exam.source, exam.locator),
      ...(exam.paidMinimum !== undefined
        ? {
            paidMinimum: fact(
              exam.paidMinimum,
              exam.source,
              exam.paidLocator ?? exam.locator,
            ),
          }
        : {}),
      maximum: fact(exam.maximum, exam.source, exam.locator),
    }));
    const hasAdditional = additionalExams.length > 0;
    const examsSource = first?.source ?? row.tuition.source;
    const examsLocator = first?.locator ?? `${row.code} ${row.title}`;
    const dviTitle = hasAdditional
      ? additionalExams.map((exam) => exam.title.value).join(", ")
      : null;
    const notApplicable = hasAdditional
      ? {}
      : { status: "not_applicable" as const };
    const places = (entry: PackageProgram["budgetPlaces"]) => {
      if (entry.notApplicable && entry.value !== null)
        throw new Error(
          `У группы ${row.slug} одновременно указаны места и отсутствие набора`,
        );
      return published(
        entry,
        entry.notApplicable ? { status: "not_applicable" } : {},
      );
    };
    const budget = places(row.budgetPlaces);
    const paid = places(row.paidPlaces);
    const tuition = published(row.tuition);
    const quota = (key: "special" | "separate" | "target" | "general") =>
      row.quotas?.[key]
        ? published(row.quotas[key])
        : fact<number>(
            null,
            row.budgetPlaces.source,
            row.budgetPlaces.locator,
            {
              note: row.budgetPlaces.note,
            },
          );
    const unknownFlag = (note: string) =>
      fact<boolean>(null, examsSource, examsLocator, { note });
    const scale = reference?.examScale ?? null;
    return {
      id: row.slug,
      ...(nextIntake && { nextIntake }),
      slug: row.slug,
      universitySlug: pkg.universitySlug,
      code: row.code,
      title: row.title,
      level: row.level as Program["level"],
      form: row.form as Program["form"],
      duration: row.duration ?? "Срок уточняется",
      faculty: row.faculty,
      campus: row.campus,
      language: row.language,
      subjects: row.exams.map((exam) => exam.subjects.join(" / ")),
      examRequirements,
      passingScore:
        passingScoreValue.status === "verified"
          ? passingScoreValue.value
          : null,
      passingScoreValue,
      passingScoreExamScale: passingScoreValue.value === null ? null : scale,
      passingHistory,
      paidPassingHistory,
      placesHistory: budget.value === null ? [] : [budget],
      tuitionHistory: tuition.value === null ? [] : [tuition],
      competitionHistory: [],
      minScore: null,
      budgetPlaces: budget.value,
      budgetPlacesValue: budget,
      paidPlaces: paid.value,
      paidPlacesValue: paid,
      tuition: tuition.value,
      tuitionValue: tuition,
      dvi: dviTitle,
      dviValue: fact(dviTitle, examsSource, examsLocator, notApplicable),
      dviMax: fact<number>(
        additionalExams.length === 1 ? additionalExams[0].maximum.value : null,
        examsSource,
        examsLocator,
        notApplicable,
      ),
      additionalExams: hasAdditional ? additionalExams : undefined,
      individualAchievementsMax: row.achievementsMax
        ? published(row.achievementsMax)
        : fact<number>(null, examsSource, examsLocator, {
            note: "Предел баллов за индивидуальные достижения по правилам приёма не сверялся.",
          }),
      quotas: {
        special: quota("special"),
        separate: quota("separate"),
        target: quota("target"),
        general: quota("general"),
      },
      hostel: unknownFlag(
        "Право заселения и наличие мест зависят от категории поступающего.",
      ),
      militaryCenter: unknownFlag(
        "Доступность военного учебного центра для программы не сверялась.",
      ),
      sourceUrl: pkg.sources[examsSource].url,
      admissionsUrl: row.programUrl ?? pkg.admissionsUrl,
      trust: {
        dataYear: pkg.year,
        status: row.review.status as DataStatus,
        completeness: 0,
        checkedAt: pkg.checkedAt,
        checkedBy: "Редакция Поступай",
        nextReviewAt: nextMonth(pkg.checkedAt),
        sourceName: pkg.sourceName,
        sourceDocumentTitle: pkg.documentTitle,
        sourceSection: `${row.campus}, ${row.code}, ${row.title}`,
        note: row.review.note,
      },
      tags: row.tags,
    };
  });
}

export const packageProgramInputs: ProgramInput[] =
  programPackages.flatMap(packagePrograms);
