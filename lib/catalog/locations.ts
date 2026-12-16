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
