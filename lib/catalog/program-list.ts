import type { ExamFact } from "../admissions/exams";
import type { MatchProgramInput } from "../admissions/matching";
import type { FactValue, SourcedValue } from "../admissions/types";
import type { Program, University } from "../data";

export type ProgramListItem = MatchProgramInput &
  Pick<
    Program,
    | "id"
    | "universitySlug"
    | "university"
    | "title"
    | "code"
    | "faculty"
    | "form"
    | "level"
    | "subjects"
    | "passingScore"
    | "budgetPlaces"
    | "tuition"
  > & {
    trust: Pick<Program["trust"], "dataYear" | "status" | "completeness">;
    budgetPlacesValue: FactValue<number>;
    paidPlacesValue: FactValue<number>;
    tuitionValue: FactValue<number>;
    hostel: FactValue<boolean>;
    militaryCenter: FactValue<boolean>;
  };

export type ProgramListUniversity = Pick<
  University,
  "id" | "slug" | "shortName" | "color" | "logoUrl" | "logoBackground"
>;

function fact<T>({ value, year, status }: SourcedValue<T>): FactValue<T> {
  return { value, year, status };
}

function examFact<T>(source: SourcedValue<T>): ExamFact<T> {
  return { ...fact(source), sourceUrl: source.sourceUrl };
}

export function programListItem(program: Program): ProgramListItem {
  return {
    id: program.id,
    slug: program.slug,
    universitySlug: program.universitySlug,
    campus: program.campus,
    nextIntake: program.nextIntake,
    university: program.university,
    universityShort: program.universityShort,
    title: program.title,
    code: program.code,
    faculty: program.faculty,
    form: program.form,
    level: program.level,
    subjects: program.subjects,
    passingScore: program.passingScore,
    passingScoreValue: fact(program.passingScoreValue),
    passingScoreExamScale: program.passingScoreExamScale,
    ...(program.nextIntake?.comparableWith ||
    program.passingHistory?.some(
      (point) =>
        point.year === program.trust.dataYear &&
        point.status === "not_applicable",
    )
      ? {
          passingHistory: program.passingHistory
            .filter(
              (point) =>
                point.year === program.trust.dataYear ||
                (program.nextIntake?.comparableWith &&
                  point.year === program.nextIntake.year - 1),
            )
            .map((point) => ({ ...fact(point), examScale: point.examScale })),
        }
      : {}),
    paidPassingHistory: program.paidPassingHistory
      ?.filter(
        (p) =>
          p.year === program.trust.dataYear - 1 ||
          (program.nextIntake?.comparableWith &&
            p.year === program.nextIntake.year - 1),
      )
      .map((p) => ({ ...fact(p), examScale: p.examScale })),
    budgetPlaces: program.budgetPlaces,
    budgetPlacesValue: fact(program.budgetPlacesValue),
    paidPlacesValue: fact(program.paidPlacesValue),
    quotas: { general: fact(program.quotas.general) },
    tuition: program.tuition,
    tuitionValue: fact(program.tuitionValue),
    hostel: fact(program.hostel),
    militaryCenter: fact(program.militaryCenter),
    individualAchievementsMax: fact(program.individualAchievementsMax),
    dviValue: examFact(program.dviValue),
    dviMax: examFact(program.dviMax),
    dviMinimum: program.dviMinimum && examFact(program.dviMinimum),
    additionalExams: program.additionalExams?.map((exam) => ({
      id: exam.id,
      title: examFact(exam.title),
      minimum: examFact(exam.minimum),
      paidMinimum: exam.paidMinimum && examFact(exam.paidMinimum),
      maximum: examFact(exam.maximum),
    })),
    examRequirements: program.examRequirements.map((requirement) => ({
      subjects: requirement.subjects,
      foreignLanguages: requirement.foreignLanguages,
      required: requirement.required,
      minimum: fact(requirement.minimum),
      paidSubjectMinimums:
        requirement.paidSubjectMinimums &&
        Object.fromEntries(
          Object.entries(requirement.paidSubjectMinimums).map(
            ([key, value]) => [key, fact(value)],
          ),
        ),
      subjectMinimums:
        requirement.subjectMinimums &&
        Object.fromEntries(
          Object.entries(requirement.subjectMinimums).map(
            ([subject, value]) => [subject, fact(value)],
          ),
        ),
    })),
    trust: {
      dataYear: program.trust.dataYear,
      status: program.trust.status,
      completeness: program.trust.completeness,
    },
  };
}
