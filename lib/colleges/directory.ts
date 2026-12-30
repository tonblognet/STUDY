import {
  collegeTeachingCities,
  resolveCollegeCity,
  sameCollegeCity,
  collegeFilters,
  collegeAdmissionYears,
  hasCollegeIntake,
} from "./admissions";
import { collegeEntries, normalize } from "./registry";

export * from "./registry";

const compare = new Intl.Collator("ru", { numeric: true }).compare;
const indexed = collegeEntries.map((entry) => ({
  entry,
  text: normalize(
    [entry.name, entry.legalName, entry.city, entry.region, entry.address].join(
      " ",
    ),
  ),
}));
export const collegeRegions = [
  ...new Set(collegeEntries.map((entry) => entry.region)),
].sort(compare);

export function collegeCities(region: string) {
  return [
    ...new Set([
      ...collegeTeachingCities(region).map(
        (name) => resolveCollegeCity(name) ?? name,
      ),
      ...collegeEntries
        .filter((entry) => !region || entry.region === region)
        .flatMap((entry) =>
          entry.city ? [resolveCollegeCity(entry.city) ?? entry.city] : [],
        ),
    ]),
  ].sort(compare);
}

export function searchColleges(
  params: Record<string, string | string[] | undefined>,
) {
  const query =
    typeof params.q === "string" ? params.q.trim().slice(0, 160) : "";
  const region =
    typeof params.region === "string" && collegeRegions.includes(params.region)
      ? params.region
      : "";
  const cities = collegeCities(region);
  const city =
    typeof params.city === "string"
      ? (resolveCollegeCity(params.city) ?? "")
      : "";
  const ownership =
    params.ownership === "public" || params.ownership === "private"
      ? params.ownership
      : "";
  const year =
    typeof params.year === "string" && /^(?:20\d{2}|2100)$/.test(params.year)
      ? params.year
      : "";
  const grade =
    params.grade === "9" || params.grade === "11" ? params.grade : "";
  const code = query.match(/(?:^|\s)(\d{2}\.0[12]\.\d{2})(?=\s|$)/)?.[1];
  const filters = collegeFilters({ ...params, code, city: undefined });
  const filtered = !!year || Object.values(filters).some(Boolean);
  if (city && filtered) filters.city = city;
  const tokens = normalize(code ? query.replace(code, " ") : query)
    .split(" ")
    .filter(Boolean);
  const matches = indexed.filter(
    ({ entry, text }) =>
      (!region || entry.region === region) &&
      (filtered ||
        !city ||
        sameCollegeCity(entry.city, city) ||
        hasCollegeIntake(entry.slug, undefined, { city })) &&
      (!ownership || entry.ownership === ownership) &&
      (!filtered ||
        hasCollegeIntake(
          entry.slug,
          year ? Number(year) : undefined,
          filters,
        )) &&
      tokens.every((token) => text.includes(token)),
  );
  const size = 24;
  const pages = Math.max(1, Math.ceil(matches.length / size));
  const parsedPage =
    typeof params.page === "string" && /^[1-9]\d*$/.test(params.page)
      ? Number(params.page)
      : 1;
  const page = Math.min(parsedPage, pages);
  return {
    query,
    region,
    city,
    cities,
    ownership,
    year,
    years: collegeAdmissionYears,
    filters,
    grade,
    page,
    pages,
    total: matches.length,
    entries: matches
      .slice((page - 1) * size, page * size)
      .map(({ entry }) => entry),
  };
}
