import { describe, expect, it } from "vitest";
import {
  branchesByHead,
  collegeDirectoryEntries,
  collegeEntries,
  getCollege,
  outsideCatalog,
  safeWebsite,
  searchColleges,
  unresolved,
} from "./directory";
import { collegeProfiles, getCollegeProfile } from "./profiles";

describe("college directory", () => {
  it("accounts for every historical entry and keeps branches off independent routes", () => {
    expect(collegeEntries).toHaveLength(3097);
    expect(collegeDirectoryEntries).toHaveLength(4155);
    const branches = [...branchesByHead.values()].flat();
    expect(branches.length + outsideCatalog.length + unresolved.length).toBe(
      1058,
    );
    expect(new Set(branches.map(({ slug }) => slug)).size).toBe(
      branches.length,
    );
    expect(
      branchesByHead
        .get("college-111170")
        ?.some(({ slug }) => slug === "college-14014352"),
    ).toBe(true);
    expect(getCollege("college-14014352")).toBeUndefined();
  });

  it("combines name, region, city and ownership in a shareable result", () => {
    const result = searchColleges({
      q: "СОВРЕМЕННОГО управления",
      region: "г.Москва",
      city: "Москва",
      ownership: "private",
    });
    expect(result.entries.map(({ slug }) => slug)).toContain("college-108819");
    expect(
      result.entries.every(
        ({ region, city, ownership }) =>
          region === "г.Москва" && city === "Москва" && ownership === "private",
      ),
    ).toBe(true);
    expect(searchColleges({ q: "неттакогоколледжа" }).total).toBe(0);
  });

  it("normalizes invalid parameters and bounds pagination", () => {
    const result = searchColleges({
      region: ["г.Москва"],
      city: "неизвестно",
      page: "7777",
    });
    expect(result.region).toBe("");
    expect(result.city).toBe("");
    expect(result.page).toBe(result.pages);
    expect(result.entries).not.toEqual(searchColleges({ page: "1" }).entries);
  });

  it("keeps historical records and sourced college facts distinct", () => {
    const college = getCollege("college-109606");
    const profile = getCollegeProfile("college-109606");
    expect(college?.directory.sourceYear).toBe(2025);
    expect(profile?.contacts.email?.sourceUrl).toContain("/sveden/common");
    expect(
      profile?.programs.every(
        ({ code, forms, sourceYear }) =>
          /^\d{2}\.0[12]\.\d{2}$/.test(code) && forms && sourceYear === null,
      ),
    ).toBe(true);
    expect(profile?.programs.length).toBeGreaterThan(0);
    expect(safeWebsite("javascript:alert(1)")).toBeNull();
    expect(safeWebsite("https://name:password@college.ru")).toBeNull();
  });
});

describe("college profiles from official sites", () => {
  const hostOf = (url: string) =>
    new URL(url).hostname.replace(/^www\./, "").toLowerCase();

  it("belong to a head college once and cite that college's own site", () => {
    const seen = new Set<string>();
    for (const profile of collegeProfiles) {
      expect(seen.has(profile.slug), profile.slug).toBe(false);
      seen.add(profile.slug);
      const college = getCollege(profile.slug);
      expect(college, profile.slug).toBeDefined();
      const site = hostOf(college!.website!);
      const facts = [...Object.values(profile.contacts), ...profile.programs];
      expect(facts.length, profile.slug).toBeGreaterThan(0);
      for (const fact of facts) {
        const host = hostOf(fact!.sourceUrl);
        expect(
          host === site ||
            host.endsWith(`.${site}`) ||
            site.endsWith(`.${host}`),
          `${profile.slug}: ${fact!.sourceUrl}`,
        ).toBe(true);
        expect(fact!.sourceSha256, profile.slug).toMatch(/^[a-f0-9]{64}$/);
        expect(Number.isNaN(Date.parse(fact!.checkedAt)), profile.slug).toBe(
          false,
        );
      }
    }
  });
});
