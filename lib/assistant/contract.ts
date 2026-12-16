import { z } from "zod";

export const maxMessageLength = 500;
export const historyLimit = 6;
const message = z.string().trim().min(1).max(maxMessageLength);
export const questionSchema = z.strictObject({
  question: message,
  previous: z.array(message).max(historyLimit).default([]),
  consult: z.boolean().default(false),
  useModel: z.boolean().default(false),
});

const link = z.strictObject({
  title: z.string(),
  href: z.string().regex(/^\/(?:programs|universities)(?:[/?#]|$)/),
  university: z.string(),
  city: z.string(),
  facts: z
    .array(z.strictObject({ label: z.string(), url: z.httpUrl() }))
    .max(2),
});

// Validate the same structure in the response and in this tab's stored history.
export const answerSchema = z.strictObject({
  paragraphs: z.array(z.string()),
  results: z.array(link).max(4),
  offerPlus: z.boolean(),
  showMatch: z.boolean(),
});
export const historySchema = z
  .array(
    z.strictObject({
      question: message,
      answer: answerSchema,
    }),
  )
  .max(historyLimit);
export type Question = z.infer<typeof questionSchema>;
export type Answer = z.infer<typeof answerSchema>;
export type History = z.infer<typeof historySchema>;
