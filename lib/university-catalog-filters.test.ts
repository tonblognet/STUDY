import { describe, expect, it } from "vitest";
import {
  parseUniversityQuery,
  searchUniversities,
  universityHref,
  UNIVERSITY_PAGE_SIZE,
  type UniversityCatalogEntry,
} from "./university-catalog-filters";

const fixture = (
  id: string,
  city: string,
  ownership: "state" | "private",
  facultyCount = 0,
): UniversityCatalogEntry => ({
  id,
  slug: id,
  name: `Университет ${id}`,
  shortName: id,
  city,
  address: "Адрес уточняется",
  website: "https://example.edu/",
  color: "#123456",
  description: "",
  militaryCenter: null,
  directory: {
    ownership,
    kind: "university",
    legalName: `Университет ${id}`,
  },
  catalogProgramCount: 0,
  offeringCount: 0,
  facultyCount,
  campaignCount: 0,
  factCount: 0,
  evidence: {
    fieldCount: 0,
    hasContacts: false,
    checkedAt: null,
    licenseAsOf: null,
  },
});

const find = (
  entries: UniversityCatalogEntry[],
  search: Record<string, string>,
) => searchUniversities(entries, parseUniversityQuery(search));

describe("nationwide university filters", () => {
  const entries = [
    fixture("a", "Москва", "state", 2),
    fixture("b", "Казань", "private", 1),
    fixture("c", "Казань", "state"),
    fixture("d", "Орёл", "state"),
  ];
  it("combines city, ownership and faculty evidence without matching admission programs", () => {
    expect(
      find(entries, {
        city: "Казань",
        ownership: "private",
        has: "faculties",
      }).rows.map((entry) => entry.id),
    ).toEqual(["b"]);
    expect(
      find(entries, { city: "Казань", ownership: "state", has: "faculties" })
        .rows,
    ).toEqual([]);
  });
  it("searches the city explicitly and normalizes ё", () => {
    expect(
      find(entries, { q: "  орел  " }).rows.map((entry) => entry.id),
    ).toEqual(["d"]);
    expect(find(entries, { q: "КАЗАНЬ" }).matched).toBe(2);
  });
  it("matches an oblast independently of the adjacent city", () => {
    const suburb = fixture("f", "Химки", "state");
    suburb.directory!.region = "Московская область";
    const result = find([...entries, suburb], { region: "Московская область" });
    expect(result.rows.map(({ id }) => id)).toEqual(["f"]);
    expect(result.regions).toEqual([["Московская область", 1]]);
    expect(
      new URL(
        universityHref(result.query),
        "http://localhost",
      ).searchParams.get("region"),
    ).toBe("Московская область");
  });
  it("keeps a missing city empty and reset restores the complete directory", () => {
    expect(find(entries, { city: "Нет такого города" }).rows).toEqual([]);
    const all = find(entries, { sort: "name" });
    expect(all.rows.map((entry) => entry.id)).toEqual(["a", "b", "c", "d"]);
    expect(all.total).toBe(entries.length);
  });
  it("counts each facet over the rows matching the other filters", () => {
    const result = find(entries, { city: "Казань" });
    expect(result.has.faculties).toBe(1);
    expect(Object.fromEntries(result.cities)).toEqual({
      Казань: 2,
      Москва: 1,
      Орёл: 1,
    });
    expect(
      Object.fromEntries(find(entries, { has: "faculties" }).cities),
    ).toEqual({ Казань: 1, Москва: 1 });
  });
  it("opens richer cards first and paginates on the server", () => {
    const many = Array.from({ length: UNIVERSITY_PAGE_SIZE + 3 }, (_, index) =>
      fixture(`u${String(index).padStart(2, "0")}`, "Тверь", "state"),
    );
    many[10] = { ...many[10], catalogProgramCount: 5 };
    const first = find(many, {});
    expect(first.rows).toHaveLength(UNIVERSITY_PAGE_SIZE);
    expect(first.rows[0].id).toBe("u10");
    expect(first.pages).toBe(2);
    expect(find(many, { page: "2" }).rows).toHaveLength(3);
    expect(find(many, { page: "999" }).query.page).toBe(2);
  });
  it("ignores malformed filter values and writes clean links", () => {
    const query = parseUniversityQuery({
      ownership: "evil",
      has: "<script>",
      page: "-4",
      q: ["МГУ", "второй"],
    });
    expect(query).toMatchObject({ ownership: "", has: "", page: 1, q: "МГУ" });
    expect(universityHref(query)).toBe(
      `/universities?q=${encodeURIComponent("МГУ")}`,
    );
    expect(universityHref(parseUniversityQuery({}))).toBe("/universities");
  });
});
