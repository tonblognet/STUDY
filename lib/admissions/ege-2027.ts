import { z } from "zod";
import data from "@/data-sources/admissions/ege-2027.json";
import { EXAM_SUBJECTS } from "./constants";

const source = z.strictObject({
  title: z.string().min(1),
  order: z.string().min(1),
  section: z.string().min(1),
  url: z
    .string()
    .regex(/^https?:\/\/publication\.pravo\.gov\.ru\/document\/\d{16}$/),
  sha256: z.string().regex(/^[0-9a-f]{64}$/),
});
const day = z.iso.date().startsWith("2027-");
const subject = z.enum(EXAM_SUBJECTS);
const score = z.int().min(1).max(100);
const duration = z.int().positive().max(360);
export const egeCalendarSchema = z.strictObject({
  year: z.literal(2027),
  checkedAt: z.iso.date(),
  status: z.literal("verified"),
  sources: z.strictObject({
    science: source,
    education: source,
    calendar: source,
  }),
  minimums: z.record(
    subject,
    z.strictObject({ science: score, education: score }),
  ),
  startLocal: z.iso.time({ precision: -1 }),
  exams: z
    .array(
      z.strictObject({
        subject,
        part: z.string().min(1).optional(),
        minutes: duration,
        chineseMinutes: duration.optional(),
        main: z.array(day).min(1).max(2),
        reserve: z.array(day).length(2),
        early: day,
        earlyReserve: day.startsWith("2027-04-"),
        autumn: day.startsWith("2027-09-").optional(),
        autumnReserve: day.startsWith("2027-09-").optional(),
        retake: day,
      }),
    )
    .refine(
      (rows) =>
        new Set(rows.map((row) => row.subject)).size === EXAM_SUBJECTS.length &&
        new Set(rows.map((row) => row.subject + "/" + (row.part ?? "")))
          .size === rows.length &&
        rows.every((row) => {
          const september =
            row.subject === "Русский язык" || row.part === "базовая";
          if (!!row.autumn !== september || !!row.autumnReserve !== september)
            return false;
          const dates = [
            row.early,
            row.earlyReserve,
            ...row.main,
            ...row.reserve,
            row.retake,
            ...(row.autumn && row.autumnReserve
              ? [row.autumn, row.autumnReserve]
              : []),
          ];
          return dates.every((d, i) => !i || d > dates[i - 1]);
        }),
      "Проверь предметы и порядок дат ЕГЭ",
    ),
});

export const ege2027 = egeCalendarSchema.parse(data);
export const periods = {
  main: "Основной",
  reserve: "Резерв в июне",
  retake: "Пересдача",
  early: "Досрочный",
  earlyReserve: "Резерв в апреле",
  autumn: "Сентябрь",
  autumnReserve: "Резерв в сентябре",
};
export type Period = keyof typeof periods;
export function calendarPeriod(value: unknown): Period {
  return typeof value === "string" && Object.hasOwn(periods, value)
    ? (value as Period)
    : "main";
}
export function examDays(period: Period) {
  const days = new Map<string, typeof ege2027.exams>();
  for (const exam of ege2027.exams) {
    const dates = exam[period];
    if (!dates) continue;
    for (const date of Array.isArray(dates) ? dates : [dates]) {
      const exams = days.get(date) ?? [];
      exams.push(exam);
      days.set(date, exams);
    }
  }
  return [...days].sort(([a], [b]) => a.localeCompare(b));
}
const dayMonth = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "long",
  timeZone: "UTC",
});
export function examDate(iso: string) {
  return dayMonth.format(new Date(iso));
}
