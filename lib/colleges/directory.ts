import { collegeAdmissionYears, hasCollegeIntake } from "./admissions";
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
    ...new Set(
      collegeEntries
        .filter((entry) => !region || entry.region === region)
        .flatMap((entry) => (entry.city ? [entry.city] : [])),
    ),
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
    typeof params.city === "string" && cities.includes(params.city)
      ? params.city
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
  const tokens = normalize(query).split(" ").filter(Boolean);
  const matches = indexed.filter(
    ({ entry, text }) =>
      (!region || entry.region === region) &&
      (!city || entry.city === city) &&
      (!ownership || entry.ownership === ownership) &&
      ((!year && !grade) ||
        hasCollegeIntake(
          entry.slug,
          year ? Number(year) : undefined,
          grade === "9" ? 9 : grade === "11" ? 11 : undefined,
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
    grade,
    page,
    pages,
    total: matches.length,
    entries: matches
      .slice((page - 1) * size, page * size)
      .map(({ entry }) => entry),
  };
}
