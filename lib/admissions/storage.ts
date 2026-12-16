import type { ScoreSet } from "./types";
import type { UserState } from "@/lib/user-state/types";
import { scoreSetSchema } from "@/lib/user-state/validation";
import { bookmarkSchema, mergeBookmarks } from "@/lib/user-state/bookmarks";

export const STORAGE_KEYS = {
  catalogView: "postupai:catalog-view",
  favorites: "postupai:favorites",
  comparison: "postupai:comparison",
  scoreSets: "postupai:score-sets",
  bookmarks: "postupai:bookmarks",
} as const;

function readStoredArray(key: string): unknown[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(window.localStorage.getItem(key) ?? "[]");
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

export function readStoredList(key: string): string[] {
  return readStoredArray(key).filter(
    (item): item is string => typeof item === "string",
  );
}

export function writeStoredList(key: string, value: string[]) {
  window.localStorage.setItem(key, JSON.stringify([...new Set(value)]));
  window.dispatchEvent(
    new CustomEvent("postupai:storage", { detail: { key } }),
  );
}

export function readScoreSets(): ScoreSet[] {
  if (typeof window === "undefined") return [];
  try {
    const value = JSON.parse(
      window.localStorage.getItem(STORAGE_KEYS.scoreSets) ?? "[]",
    );
    return Array.isArray(value)
      ? value
          .flatMap((item) => {
            if (!item || typeof item !== "object") return [];
            const updatedAt =
              typeof item.updatedAt === "string" &&
              /^\d{4}-\d{2}-\d{2}$/.test(item.updatedAt)
                ? `${item.updatedAt}T00:00:00.000Z`
                : item.updatedAt;
            const parsed = scoreSetSchema.safeParse({ ...item, updatedAt });
            return parsed.success ? [parsed.data] : [];
          })
          .slice(0, 8)
      : [];
  } catch {
    return [];
  }
}

export function writeScoreSets(value: ScoreSet[]) {
  window.localStorage.setItem(STORAGE_KEYS.scoreSets, JSON.stringify(value));
  window.dispatchEvent(
    new CustomEvent("postupai:storage", {
      detail: { key: STORAGE_KEYS.scoreSets },
    }),
  );
}

export function readLocalUserState(): UserState {
  const bookmarks = readStoredArray(STORAGE_KEYS.bookmarks).flatMap((raw) => {
    const item = bookmarkSchema.safeParse(raw);
    return item.success ? [item.data] : [];
  });
  return {
    favoriteIds: readStoredList(STORAGE_KEYS.favorites),
    comparisonIds: readStoredList(STORAGE_KEYS.comparison),
    scoreSets: readScoreSets(),
    ...mergeBookmarks(bookmarks),
  };
}

export function writeLocalUserState(state: UserState) {
  writeStoredList(STORAGE_KEYS.favorites, state.favoriteIds);
  writeStoredList(STORAGE_KEYS.comparison, state.comparisonIds);
  writeScoreSets(state.scoreSets);
  if (state.bookmarks) {
    window.localStorage.setItem(
      STORAGE_KEYS.bookmarks,
      JSON.stringify(state.bookmarks),
    );
  }
}

export function clearLocalUserState() {
  if (typeof window === "undefined") return;
  window.localStorage.removeItem(STORAGE_KEYS.favorites);
  window.localStorage.removeItem(STORAGE_KEYS.comparison);
  window.localStorage.removeItem(STORAGE_KEYS.scoreSets);
  window.localStorage.removeItem(STORAGE_KEYS.bookmarks);
  window.dispatchEvent(
    new CustomEvent("postupai:storage", { detail: { key: "user-state" } }),
  );
}
