/** Keep directory region labels intact in URLs, including «г.Москва». */
export function universityRegion(entry: {
  directory?: { region?: string | null };
  address: string;
}): string {
  if (entry.directory?.region) return entry.directory.region;
  // Some records (including МФТИ) only specify the oblast in the address.
  const oblast = entry.address.match(
    /(?:^|,)\s*([А-ЯЁ][а-яё-]+)\s+обл(?:асть|\.)?\s*(?=,|$)/u,
  );
  return oblast ? `${oblast[1]} область` : "";
}

export function locationKey(value: string) {
  return value.trim().toLocaleLowerCase("ru").replaceAll("ё", "е");
}

/** Only commit a complete place on blur. Registry prefixes can be omitted
 * when exactly one settlement matches and there is no literal match. */
export function exactLocation(
  query: string,
  cities: string[],
  regions: string[],
) {
  const term = locationKey(query);
  if (!term) return;
  const exact = [...cities, ...regions].find(
    (label) => locationKey(label) === term,
  );
  if (exact) return exact;
  const candidates = cities.filter(
    (label) => locationKey(label).replace(/^(?:пгт|с|д)\.\s+/u, "") === term,
  );
  return candidates.length === 1 ? candidates[0] : undefined;
}

export function locationChoices(
  query: string,
  cities: string[],
  regions: string[],
) {
  const term = locationKey(query);
  if (!term) return [];
  return [
    ...cities.map((label) => ({ label, kind: "Город" as const })),
    ...regions.map((label) => ({ label, kind: "Регион" as const })),
  ]
    .map((item) => ({ ...item, rank: locationKey(item.label).indexOf(term) }))
    .filter((item) => item.rank >= 0)
    .sort((a, b) => a.rank - b.rank || a.label.localeCompare(b.label, "ru"))
    .slice(0, 8);
}
