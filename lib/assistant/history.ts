import { historySchema, type History } from "./contract";

// Keep answers in this tab, including when private browsing blocks storage.
const fallback = new Map<string, History>();

export function storedHistory(scope: string | null): History {
  if (!scope) return [];
  const key = "postupai:assistant:" + scope;
  const cached = fallback.get(key);
  if (cached) return cached;
  try {
    // Keep an open conversation across the rename, limited to this tab and account.
    const raw =
      sessionStorage.getItem(key) ??
      sessionStorage.getItem("postupai:max:" + scope);
    return historySchema.parse(JSON.parse(raw ?? "[]"));
  } catch {
    return [];
  }
}

export function saveHistory(scope: string | null, history: History) {
  if (!scope) return;
  const key = "postupai:assistant:" + scope;
  try {
    if (history.length) sessionStorage.setItem(key, JSON.stringify(history));
    else sessionStorage.removeItem(key);
    sessionStorage.removeItem("postupai:max:" + scope);
    fallback.delete(key);
  } catch {
    fallback.set(key, history);
  }
}

// Only an opaque reference and a public filter go into the address. Reuse
// the answer itself so that clearing the chat also removes the draft.
export function matchHref({ id, answer }: History[number]) {
  if (!id || !answer.draft) return "/match";
  const params = new URLSearchParams({
    fromScout: id,
    filters: JSON.stringify({
      referenceFunding: answer.draft.referenceFunding,
      year: answer.draft.year,
    }),
  });
  return "/match?" + params;
}

export function matchDraft(scope: string | null, fromScout?: string) {
  if (!fromScout || !scope) return;
  const answer = storedHistory(scope).find(
    (item) => item.id === fromScout,
  )?.answer;
  if (!answer?.draft) return;
  const { exams } = answer.draft;
  const scores: Record<string, number> = {};
  for (const [subject, score] of Object.entries(exams)) {
    if (typeof score === "number") scores[subject] = score;
  }
  return {
    subjects: Object.keys(exams),
    scores,
    programs: new Set(answer.results.map((row) => row.href.split("#")[0])),
  };
}
