import { isCatalogSearch } from "./bookmarks";

/** Search history is per browser and identity. It never joins a guest import. */
const historyKey = (scope: string) => `postupai:recent-searches:${scope}`;

export function readHistory(scope: string): string[] {
  try {
    const raw = JSON.parse(
      window.localStorage.getItem(historyKey(scope)) ?? "[]",
    );
    if (Array.isArray(raw)) {
      return raw
        .filter(
          (item): item is string =>
            typeof item === "string" && isCatalogSearch(item),
        )
        .slice(0, 10);
    }
  } catch {
    // Browsers can deny storage access in private sessions.
  }
  return [];
}

export function writeHistory(scope: string, searches: string[]) {
  try {
    const key = historyKey(scope);
    if (searches.length)
      window.localStorage.setItem(key, JSON.stringify(searches));
    else window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

export function rememberSearch(scope: string, href: string) {
  if (!isCatalogSearch(href)) return;
  const history = readHistory(scope);
  if (history[0] !== href)
    writeHistory(
      scope,
      [href, ...history.filter((item) => item !== href)].slice(0, 10),
    );
}
