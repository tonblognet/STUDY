import { readFileSync } from "node:fs";
import { join } from "node:path";
import { isOfficialCollegeSource } from "./registry";

interface Evidence {
  sourceUrl: string;
  checkedAt: string;
  sourceYear: number | null;
  sourceSha256: string;
}

type Contact = Evidence & { value: string };
type Program = Evidence & {
  code: string;
  title: string;
  profile: string | null;
  forms: string | null;
  sourceSection: string;
};

interface CollegeProfile {
  slug: string;
  contacts: Partial<Record<"telephone" | "email", Contact>>;
  programs: Program[];
}

// Each file is named literally so the standalone build traces it (ADR 0007).
const moscow = JSON.parse(
  readFileSync(
    join(process.cwd(), "data-sources/colleges/moscow-profiles.json"),
    "utf8",
  ),
) as { profiles: CollegeProfile[] };
const regions = JSON.parse(
  readFileSync(
    join(process.cwd(), "data-sources/colleges/region-profiles.json"),
    "utf8",
  ),
) as { profiles: CollegeProfile[] };

export const collegeProfiles = [...moscow.profiles, ...regions.profiles];
for (const { slug, contacts, programs } of collegeProfiles) {
  const sources = new Set(
    [...Object.values(contacts), ...programs].map((fact) => fact.sourceUrl),
  );
  for (const source of sources) {
    if (!isOfficialCollegeSource(slug, source)) {
      throw new Error(`У профиля ${slug} нет официального источника`);
    }
  }
}
const profilesBySlug = new Map(
  collegeProfiles.map((profile) => [profile.slug, profile]),
);

export function getCollegeProfile(slug: string) {
  return profilesBySlug.get(slug);
}
