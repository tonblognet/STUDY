import { it, expect, vi } from "vitest";
import {
  prepareIntakeDraft,
  clearIntakeDraft,
  intakeDraftScores,
} from "./intake-draft";

it("передаёт баллы только из выбранной карточки и только в том же сеансе", () => {
  vi.useFakeTimers();
  try {
    const scores = { История: 0, Информатика: 78 };
    prepareIntakeDraft("guest", "one", scores);
    expect(intakeDraftScores("guest", "one")).toEqual(scores);
    expect(intakeDraftScores("guest", "two")).toBeUndefined();
    expect(intakeDraftScores("other", "one")).toBeUndefined();
    expect(intakeDraftScores("guest")).toBeUndefined();
    vi.advanceTimersByTime(60_000);
    expect(intakeDraftScores("guest", "one")).toBeUndefined();
    prepareIntakeDraft("guest", "one", scores);
    clearIntakeDraft();
    expect(intakeDraftScores("guest", "one")).toBeUndefined();
  } finally {
    vi.useRealTimers();
  }
});
