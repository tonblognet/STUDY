import { z } from "zod";
import { EXAM_SUBJECTS } from "@/lib/admissions/constants";

export const maxMessageLength = 500;
export const historyLimit = 6;
const message = z.string().trim().min(1).max(maxMessageLength);
export const questionSchema = z.strictObject({
  question: message,
  previous: z.array(message).max(historyLimit).default([]),
  consult: z.boolean().default(false),
  useModel: z.boolean().default(false),
});

// URL normalizes Cyrillic .рф domains to ASCII. z.httpUrl rejects that TLD.
const sourceUrl = z
  .url({
    protocol: /^https?$/,
    hostname:
      /^(?=.{1,253}$)(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+(?:[a-z]{2,63}|xn--[a-z0-9-]{1,59})$/i,
  })
  .refine((value) => {
    const url = new URL(value);
    return !url.username && !url.password;
  });

const link = z.strictObject({
  title: z.string(),
  href: z.string().regex(/^\/(?:programs|universities|colleges)(?:[/?#]|$)/),
  university: z.string(),
  city: z.string(),
  facts: z.array(z.strictObject({ label: z.string(), url: sourceUrl })).max(2),
});

// Validate the same structure in the response and in this tab's stored history.
export const answerSchema = z.strictObject({
  paragraphs: z.array(z.string()),
  results: z.array(link).max(4),
  offerPlus: z.boolean(),
  showMatch: z.boolean(),
  campaign: z
    .enum(["calendar", "minimums", "universities", "colleges"])
    .optional(),
  collegeYear: z.union([z.literal(2026), z.literal(2027)]).optional(),
  calendarPeriod: z
    .enum([
      "main",
      "early",
      "reserve",
      "retake",
      "earlyReserve",
      "autumn",
      "autumnReserve",
    ])
    .optional(),
  references: z
    .array(z.strictObject({ label: z.string(), url: sourceUrl }))
    .max(3)
    .optional(),
  refinements: z
    .array(
      z.enum([
        "Только бюджет",
        "Только платное",
        "Бюджет и платное",
        "По всей России",
      ]),
    )
    .max(2)
    .optional(),
  draft: z
    .strictObject({
      referenceFunding: z.enum(["budget", "paid"]),
      year: z.literal(2027).optional(),
      exams: z.partialRecord(
        z.enum(EXAM_SUBJECTS),
        z.number().int().min(0).max(100).nullable(),
      ),
    })
    .optional(),
});
export const historySchema = z
  .array(
    z.strictObject({
      id: z.uuid().optional(),
      question: message,
      answer: answerSchema,
    }),
  )
  .max(historyLimit);
export type Question = z.infer<typeof questionSchema>;
export type Answer = z.infer<typeof answerSchema>;
export type History = z.infer<typeof historySchema>;
