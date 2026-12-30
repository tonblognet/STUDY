// A single same-tab navigation. Never serialise a score into a URL, storage
// or an account. A reload, a different account or a different card starts empty.
type Draft = { scope: string; slug: string; scores: Record<string, number> };
let pending: Draft | undefined;
let expiry: ReturnType<typeof setTimeout> | undefined;

export function clearIntakeDraft() {
  clearTimeout(expiry);
  pending = undefined;
}

export function prepareIntakeDraft(
  scope: string | null,
  slug: string,
  scores: Record<string, number>,
) {
  clearIntakeDraft();
  if (!scope || !Object.keys(scores).length) return;
  pending = { scope, slug, scores: { ...scores } };
  expiry = setTimeout(clearIntakeDraft, 60_000);
}

export function intakeDraftScores(scope: string | null, slug?: string) {
  return pending && pending.scope === scope && pending.slug === slug
    ? { ...pending.scores }
    : undefined;
}
