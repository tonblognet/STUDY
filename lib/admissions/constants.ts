import type { DataStatus, MatchCategory } from "./types";

export const PROGRAM_LEVELS = [
  "Бакалавриат",
  "Специалитет",
  "Базовое высшее образование",
] as const;
export type ProgramLevel = (typeof PROGRAM_LEVELS)[number];

export const DATA_STATUS_LABELS: Record<DataStatus, string> = {
  verified: "Проверено",
  not_published: "Не опубликовано",
  pending_review: "Ожидает проверки",
  outdated: "Устарело",
  conflicting_sources: "Источники расходятся",
  not_applicable: "Не применяется",
};

export const MATCH_RULES = {
  highMargin: 15,
  ambitiousFloor: -20,
  maximumIndividualAchievements: 10,
  outdatedAfterDays: 180,
} as const;

export const MATCH_LABELS: Record<MatchCategory, string> = {
  high: "Выше проходного",
  competitive: "На уровне проходного",
  ambitious: "Ниже проходного",
  insufficient: "Без сравнения",
};

export const ELIGIBILITY_LABELS = {
  eligible: "Минимумы выполнены",
  ineligible: "Минимумы не выполнены",
  unknown: "Нужно уточнить",
} as const;

export const FOREIGN_LANGUAGES = [
  "Английский",
  "Немецкий",
  "Французский",
  "Испанский",
  "Китайский",
] as const;

export const EXAM_SUBJECTS = [
  "Русский язык",
  "Математика",
  "Информатика",
  "Физика",
  "География",
  "Химия",
  "Биология",
  "Обществознание",
  "История",
  "Литература",
  "Иностранный язык",
] as const;
