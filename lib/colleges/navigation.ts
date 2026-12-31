/** Suggestions are national. Recheck a selection against the active filters
 * on the server before offering a link to the matching plan. */
export function collegeSuggestionHref(
  item: { slug: string; label: string },
  form?: FormData,
) {
  const filters = new URLSearchParams();
  for (const key of [
    "year",
    "region",
    "city",
    "grade",
    "form",
    "funding",
    "ownership",
  ]) {
    const value = form?.get(key);
    if (typeof value === "string" && value.trim())
      filters.set(key, value.trim());
  }
  if (!filters.size) return "/colleges/" + encodeURIComponent(item.slug);
  filters.set("q", item.label);
  return "/colleges?" + filters.toString();
}

export function collegeResetYear(
  requested: string | string[] | undefined,
  selected: number | undefined,
  available: number[],
) {
  return requested === undefined
    ? (selected ?? available[0])
    : available.find((year) => String(year) === requested);
}
