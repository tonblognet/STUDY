import { z } from "zod";
import { FOREIGN_LANGUAGES } from "../admissions/constants";
import {
  bookmarkSchema,
  fitsBookmarks,
  maxBookmarks,
  mergeBookmarks,
} from "./bookmarks";
import { EMPTY_USER_STATE, type UserState } from "./types";

export const scoreSetSchema = z.object({
  id: z
    .string()
    .trim()
    .min(1)
    .max(80)
    .regex(/^[\p{L}\p{N}_-]+$/u),
  name: z.string().trim().min(1).max(80),
  scores: z.record(
    z.string().trim().min(1).max(80),
    z.number().int().min(0).max(100),
  ),
  individualAchievements: z.number().int().min(0).max(10),
  foreignLanguage: z.enum(FOREIGN_LANGUAGES).optional(),
  dviScore: z.number().int().min(0).max(100).optional(),
  dviProgramSlug: z.string().min(1).max(100).optional(),
  additionalExamScores: z
    .record(z.string().min(1).max(220), z.number().int().min(0).max(100))
    .refine((scores) => Object.keys(scores).length <= 300)
    .optional(),
  updatedAt: z.string().datetime(),
});

export const userStateSchema = z.object({
  favoriteIds: z.array(z.string().trim().min(1).max(100)).max(200),
  comparisonIds: z.array(z.string().trim().min(1).max(100)).max(20),
  scoreSets: z.array(scoreSetSchema).max(8),
  bookmarks: z
    .array(bookmarkSchema)
    .max(maxBookmarks)
    .refine(fitsBookmarks)
    .optional(),
});

export function normalizeUserState(
  state: UserState,
  allowedProgramIds: ReadonlySet<string>,
  previousState: UserState = EMPTY_USER_STATE,
): UserState {
  const uniquePrograms = (
    ids: string[],
    previousIds: string[],
    limit: number,
  ) => {
    const retainedIds = new Set(previousIds);
    return [...new Set(ids)]
      .filter((id) => allowedProgramIds.has(id) || retainedIds.has(id))
      .slice(0, limit);
  };

  return {
    favoriteIds: uniquePrograms(
      state.favoriteIds,
      previousState.favoriteIds,
      200,
    ),
    comparisonIds: uniquePrograms(
      state.comparisonIds,
      previousState.comparisonIds,
      20,
    ),
    scoreSets: [
      ...new Map(state.scoreSets.map((item) => [item.id, item])).values(),
    ]
      .sort((left, right) => right.updatedAt.localeCompare(left.updatedAt))
      .slice(0, 8),
    // Older clients omit this field. Only a submitted empty list clears it.
    ...mergeBookmarks(state.bookmarks ?? previousState.bookmarks ?? []),
  };
}
