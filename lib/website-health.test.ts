import { describe, expect, it } from "vitest";
import { collegeDirectoryEntries } from "./colleges/directory";
import { universities } from "./data";
import { validateUniversityFactProfile } from "@/data-sources/core/university-fact-validation";
import { universityFactProfiles } from "./university-facts";
import { officialWebsite, withdrawnWebsites } from "./website-health";

describe("withdrawn organisation websites", () => {
  const entries = Object.entries(withdrawnWebsites);
  const organisations: Array<{ slug: string; website: string | null }> = [
    ...universities,
    ...collegeDirectoryEntries,
  ];

  it("does not offer the hosting provider's error page as Shaninka's site", () => {
    const school = universities.find((row) => row.slug === "shaninka")!;
    expect(officialWebsite(school)).toBeNull();
    expect(withdrawnWebsites.shaninka.reason).toBe("parked_domain");
  });

  it("withdraws a hijacked college address for every branch listing that exact URL", () => {
    const dangerous = new Set(
      entries
        .filter(
          ([slug, entry]) =>
            slug.startsWith("college-") && entry.reason === "hijacked_domain",
        )
        .map(([, entry]) => entry.website),
    );
    for (const college of collegeDirectoryEntries) {
      if (college.website && dangerous.has(college.website)) {
        expect(officialWebsite(college), college.slug).not.toBe(
          college.website,
        );
      }
    }
    const head = collegeDirectoryEntries.find(
      (row) => row.slug === "college-110820",
    )!;
    const sameCollege = collegeDirectoryEntries.filter(
      (row) => row.website === head.website,
    );
    expect(sameCollege).toHaveLength(19);
    for (const entry of sameCollege) {
      expect(officialWebsite(entry)).toBe("https://mocomk.ru/");
    }
    expect(
      collegeDirectoryEntries.some(
        (row) => row.kind === "branch" && row.website === head.website,
      ),
    ).toBe(true);
  });

  it("hides expired and gambling domains discovered when retrying college links", () => {
    for (const id of ["103497", "103621", "111073", "111112", "111781"]) {
      const college = collegeDirectoryEntries.find(
        (row) => row.slug === `college-${id}`,
      )!;
      expect(officialWebsite(college), id).toBeNull();
      expect(withdrawnWebsites[college.slug].reason).toBe(
        id === "111112" ? "parked_domain" : "hijacked_domain",
      );
    }
  });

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

  // These entries have no separate network capture. They refer to the
  // domain already checked on another card in the same college network.
  const sharedDomains = new Map([
    ["college-101039", "college-14013545"],
    ["college-14014269", "college-107204"],
    ["college-14014270", "college-107204"],
  ]);
  it("covers the head and branches sharing a compromised domain, but keeps unrelated hosts", () => {
    for (const [slug, reviewed] of sharedDomains) {
      const college = collegeDirectoryEntries.find((row) => row.slug === slug)!;
      expect(new URL(college.website!).hostname.replace(/^www\./, "")).toBe(
        new URL(withdrawnWebsites[reviewed].website).hostname.replace(
          /^www\./,
          "",
        ),
      );
      expect(officialWebsite(college), slug).toBeNull();
      expect(
        officialWebsite({ slug, website: "https://new-official.example.ru" }),
      ).toBe("https://new-official.example.ru");
    }
    const legitimate = collegeDirectoryEntries.find(
      (row) => row.slug === "college-103266",
    )!;
    expect(officialWebsite(legitimate)).toBe("http://pedcolledge.ru");
  });

  it("drops only the withdrawn link and keeps every other website", () => {
    for (const [slug, entry] of entries) {
      const shown = officialWebsite({ slug, website: entry.website });
      expect(shown, slug).not.toBe(entry.website);
      expect(shown, slug).toBe(entry.replacement?.website ?? null);
    }
    for (const organisation of organisations.filter(
      (row) => !withdrawnWebsites[row.slug] && !sharedDomains.has(row.slug),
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
      const website = profile.facts.website;
      expect(website.value, slug).not.toBe(entry.website);
      expect(website.note, slug).toContain(entry.website);
      if (entry.replacement) {
        expect(website.value, slug).toBe(entry.replacement.website);
        expect(website.status, slug).toBe("verified");
        expect(website.sourceUrl, slug).toBe(entry.replacement.sourceUrl);
        expect(website.checkedAt, slug).toBe(entry.replacement.checkedAt);
      } else {
        expect(website.value, slug).toBeNull();
        expect(website.status, slug).toBe("pending_review");
      }
    }
  });

  it("replaces a withdrawn address only with one confirmed by an official page", () => {
    const replaced = entries.filter(([, entry]) => entry.replacement);
    const medicalCollege = replaced.filter(
      ([, entry]) => entry.replacement?.website === "https://mocomk.ru/",
    );
    expect(medicalCollege).toHaveLength(19);
    expect(
      replaced
        .filter(
          ([, entry]) => entry.replacement?.website !== "https://mocomk.ru/",
        )
        .map(([slug]) => slug)
        .sort(),
    ).toEqual(["college-10006805", "college-102716", "russia-10006805"]);
    for (const [slug, entry] of replaced) {
      const replacement = entry.replacement!;
      expect(replacement.website, slug).toMatch(/^https:\/\//);
      expect(replacement.website, slug).not.toBe(entry.website);
      expect(new URL(replacement.sourceUrl).protocol, slug).toBe("https:");
      // The confirming page is on another site than the withdrawn address.
      expect(new URL(replacement.sourceUrl).hostname, slug).not.toBe(
        new URL(entry.website).hostname,
      );
      expect(replacement.sourceSection.trim().length, slug).toBeGreaterThan(10);
      expect(replacement.sourceSha256Prefix, slug).toMatch(/^[a-f0-9]{16}$/);
      expect(Number.isNaN(Date.parse(replacement.checkedAt)), slug).toBe(false);
      expect(officialWebsite({ slug, website: entry.website }), slug).toBe(
        replacement.website,
      );
      // The confirming page and the current site pass the official-source check.
      const profile = universityFactProfiles.find(
        (row) => row.universitySlug === slug,
      );
      if (profile)
        expect(validateUniversityFactProfile(profile).errors, slug).toEqual([]);
      // A record corrected in the catalog itself still wins.
      expect(
        officialWebsite({ slug, website: "https://new-official.example.ru" }),
        slug,
      ).toBe("https://new-official.example.ru");
    }
  });
});
