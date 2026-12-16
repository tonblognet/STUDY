import type { ScoreSet } from "@/lib/admissions/types";
import type { Bookmark } from "./bookmarks";

export type UserState = {
  favoriteIds: string[];
  comparisonIds: string[];
  scoreSets: ScoreSet[];
  bookmarks?: Bookmark[];
};

export const EMPTY_USER_STATE: UserState = {
  favoriteIds: [],
  comparisonIds: [],
  scoreSets: [],
};
