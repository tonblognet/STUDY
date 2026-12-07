import { readFileSync } from "node:fs";
import { join } from "node:path";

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

const { profiles } = JSON.parse(
  readFileSync(
    join(process.cwd(), "data-sources/colleges/moscow-profiles.json"),
    "utf8",
  ),
) as { profiles: CollegeProfile[] };
const profilesBySlug = new Map(
  profiles.map((profile) => [profile.slug, profile]),
);

export function getCollegeProfile(slug: string) {
  return profilesBySlug.get(slug);
}
