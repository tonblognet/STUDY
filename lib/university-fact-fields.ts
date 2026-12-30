import type { UniversityFactProfile } from "./university-facts";
import type { SourcedValue } from "./admissions/types";

export function universitySourcedFields(
  profile: UniversityFactProfile,
): Array<[string, SourcedValue<unknown>]> {
  return [
    ["website", profile.facts.website],
    ["logo_url", profile.facts.logoUrl],
    ["address", profile.facts.address],
    ["dormitory_count", profile.facts.dormitoryCount],
    ["military_center", profile.facts.militaryCenter],
    ...profile.campuses.map(
      (campus) =>
        [`campus:${campus.id}:address`, campus.address] as [
          string,
          SourcedValue<unknown>,
        ],
    ),
  ];
}
