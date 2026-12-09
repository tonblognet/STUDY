import { describe, expect, it } from "vitest";
import { collegeDirectoryEntries } from "./colleges/directory";
import { universities } from "./data";
import { universityFactProfiles } from "./university-facts";
import { officialWebsite, withdrawnWebsites } from "./website-health";

describe("withdrawn organisation websites", () => {
  const entries = Object.entries(withdrawnWebsites);
  const organisations: Array<{ slug: string; website: string | null }> = [
    ...universities,
    ...collegeDirectoryEntries,
  ];

  it("names real catalog universities and colleges by the exact listed address", () => {
    expect(entries.length).toBeGreaterThan(0);
    for (const [slug, entry] of entries) {
      const organisation = organisations.find((row) => row.slug === slug);
      expect(organisation, slug).toBeDefined();
      expect(organisation!.website, slug).toBe(entry.website);
      expect(entry.observed.trim().length, slug).toBeGreaterThan(10);
      expect(entry.bodySha256Prefix, slug).toMatch(/^[a-f0-9]{16}$/);
      expect(Number.isNaN(Date.parse(entry.checkedAt)), slug).toBe(false);
    }
  });

  it("drops only the withdrawn link and keeps every other website", () => {
    for (const [slug, entry] of entries)
      expect(officialWebsite({ slug, website: entry.website })).toBeNull();
    for (const organisation of organisations.filter(
      (row) => !withdrawnWebsites[row.slug],
    ))
      expect(officialWebsite(organisation)).toBe(organisation.website);
  });

  it("keeps a corrected address once the catalog record changes", () => {
    const [slug] = entries[0];
    expect(
      officialWebsite({ slug, website: "https://new-official.example.ru" }),
    ).toBe("https://new-official.example.ru");
    expect(officialWebsite({ slug, website: null })).toBeNull();
  });

  it("does not present a withdrawn university address as a verified fact", () => {
    for (const [slug, entry] of entries) {
      const profile = universityFactProfiles.find(
        (row) => row.universitySlug === slug,
      );
      // Colleges have no fact profile: their link is simply withdrawn.
      if (!profile) continue;
      expect(profile.facts.website.value, slug).toBeNull();
      expect(profile.facts.website.status, slug).toBe("pending_review");
      expect(profile.facts.website.note, slug).toContain(entry.website);
    }
  });
});
