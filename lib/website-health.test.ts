import { describe, expect, it } from "vitest";
import { universities } from "./data";
import { universityFactProfiles } from "./university-facts";
import { officialWebsite, withdrawnWebsites } from "./website-health";

describe("withdrawn university websites", () => {
  const entries = Object.entries(withdrawnWebsites);

  it("names real catalog universities by the exact listed address", () => {
    expect(entries.length).toBeGreaterThan(0);
    for (const [slug, entry] of entries) {
      const university = universities.find((row) => row.slug === slug);
      expect(university, slug).toBeDefined();
      expect(university!.website, slug).toBe(entry.website);
      expect(entry.observed.trim().length, slug).toBeGreaterThan(10);
      expect(entry.bodySha256Prefix, slug).toMatch(/^[a-f0-9]{16}$/);
      expect(Number.isNaN(Date.parse(entry.checkedAt)), slug).toBe(false);
    }
  });

  it("drops only the withdrawn link and keeps every other website", () => {
    for (const [slug, entry] of entries)
      expect(officialWebsite({ slug, website: entry.website })).toBeNull();
    const kept = universities.filter((row) => !withdrawnWebsites[row.slug]);
    for (const university of kept)
      expect(officialWebsite(university)).toBe(university.website);
  });

  it("keeps a corrected address once the catalog record changes", () => {
    const [slug] = entries[0];
    expect(
      officialWebsite({ slug, website: "https://new-official.example.ru" }),
    ).toBe("https://new-official.example.ru");
  });

  it("does not present a withdrawn address as a verified fact", () => {
    for (const [slug, entry] of entries) {
      const profile = universityFactProfiles.find(
        (row) => row.universitySlug === slug,
      )!;
      expect(profile.facts.website.value, slug).toBeNull();
      expect(profile.facts.website.status, slug).toBe("pending_review");
      expect(profile.facts.website.note, slug).toContain(entry.website);
    }
  });
});
