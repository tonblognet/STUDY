import { normalizeSearchText } from "./search-index";
import type { IndexedRow } from "./search";

type Institution = {
  slug: string;
  name: string;
  shortName?: string;
  city: string | null;
};

export type Suggestion = {
  label: string;
  detail: string;
} & (
  | { kind: "Направление"; query: string }
  | { kind: "Вуз" | "Колледж"; slug: string }
);

type Candidate = {
  item: Suggestion;
  title: string;
  alias: string;
};

const directions = new WeakMap<IndexedRow[], Candidate[]>();
const institutions = new WeakMap<Institution[], Candidate[]>();

function uniqueDirections(rows: IndexedRow[]) {
  const cached = directions.get(rows);
  if (cached) return cached;
  const byName = new Map<string, Candidate>();
  for (const { title, titleText, code } of rows) {
    const key = `${code} ${titleText}`;
    if (byName.has(key)) continue;
    byName.set(key, {
      title: titleText,
      alias: code,
      item: {
        kind: "Направление",
        label: title,
        detail: code === "Код не указан" ? "" : code,
        query: title.slice(0, 120),
      },
    });
  }
  const entries = [...byName.values()];
  directions.set(rows, entries);
  return entries;
}

function institutionNames(rows: Institution[], kind: "Вуз" | "Колледж") {
  const cached = institutions.get(rows);
  if (cached) return cached;
  const entries = rows.map(({ slug, name, shortName, city }) => ({
    title: normalizeSearchText(name),
    alias: normalizeSearchText(shortName ?? ""),
    item: {
      kind,
      slug,
      label: name,
      detail: [shortName !== name && shortName, city]
        .filter(Boolean)
        .join(" · "),
    },
  }));
  institutions.set(rows, entries);
  return entries;
}

function bestMatches(entries: Candidate[], query: string, limit: number) {
  const term = normalizeSearchText(query);
  if (term.length < 2) return [];
  const tokens = term.split(" ");
  const matches: Array<{ priority: number; item: Suggestion }> = [];
  for (const { title, alias, item } of entries) {
    if (
      !tokens.every((token) => title.includes(token) || alias.includes(token))
    )
      continue;
    const priority =
      title === term || alias === term
        ? 0
        : title.startsWith(term) || alias.startsWith(term)
          ? 1
          : title.includes(term)
            ? 2
            : 3;
    matches.push({ priority, item });
  }
  matches.sort(
    (a, b) =>
      a.priority - b.priority || a.item.label.length - b.item.label.length,
  );
  const seen = new Set<string>();
  const results: typeof matches = [];
  for (const { item, priority } of matches) {
    if (item.kind === "Направление") {
      const byCode = /^\d/.test(term) && item.detail.startsWith(term);
      const query = byCode ? item.detail : item.query;
      // Some universities repeat a title for every intake year.
      const key = normalizeSearchText(query)
        .replace(/\s+(?:год набора )?20\d{2}(?:[-–]20\d{2})?(?: г\.н\.)?$/u, "")
        .replace(/\.+$/u, "");
      if (seen.has(key)) continue;
      seen.add(key);
      results.push({
        priority,
        item: { ...item, query, detail: byCode ? item.detail : "" },
      });
    } else results.push({ priority, item });
    if (results.length === limit) break;
  }
  return results;
}

/** Reuse the server publication. Only a short list of labels goes to the client. */
export function catalogSuggestions(
  query: string,
  schools: Institution[],
  kind: "Вуз" | "Колледж",
  rows?: IndexedRow[],
) {
  return [
    ...(rows ? bestMatches(uniqueDirections(rows), query, 4) : []),
    ...bestMatches(institutionNames(schools, kind), query, rows ? 3 : 6),
  ]
    .sort((a, b) => a.priority - b.priority)
    .map(({ item }) => item);
}
