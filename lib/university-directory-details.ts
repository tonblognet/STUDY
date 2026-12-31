import snapshot from "@/data-sources/moscow/profiles.json";
import regionalSnapshot from "@/data-sources/russia/profiles.json";
import enrichment from "@/data-sources/russia/moscow-enrichment-2026-10-09.json";
import regionalEnrichment from "@/data-sources/russia/regional-enrichment-2026-10-09.json";
import regionalEnrichmentOctober10 from "@/data-sources/russia/regional-enrichment-2026-10-10.json";
import moscowEnrichmentOctober10 from "@/data-sources/russia/moscow-enrichment-2026-10-10.json";
import moscowEnrichmentOctober11 from "@/data-sources/russia/moscow-enrichment-2026-10-11.json";
import regionalEnrichmentOctober11 from "@/data-sources/russia/regional-enrichment-2026-10-11.json";
import moscowEnrichmentOctober20 from "@/data-sources/russia/moscow-enrichment-2026-10-20.json";
import regionalNorthEnrichmentOctober20 from "@/data-sources/russia/regional-north-enrichment-2026-10-20.json";
import regionalSouthEnrichmentOctober20 from "@/data-sources/russia/regional-south-enrichment-2026-10-20.json";
import moscowEnrichmentOctober22 from "@/data-sources/russia/moscow-enrichment-2026-10-22.json";
import regionalEnrichmentOctober22 from "@/data-sources/russia/regional-enrichment-2026-10-22.json";
import contactsEnrichmentOctober22 from "@/data-sources/russia/contacts-enrichment-2026-10-22.json";
import regionalEducationOctober25 from "@/data-sources/russia/regional-education-enrichment-2026-10-25.json";
import regionalStructureOctober25 from "@/data-sources/russia/regional-structure-enrichment-2026-10-25.json";
import contactsEnrichmentOctober25 from "@/data-sources/russia/contacts-enrichment-2026-10-25.json";
import coreEnrichmentNovember9 from "@/data-sources/russia/core-enrichment-2026-11-09.json";
import moscowEnrichmentNovember9 from "@/data-sources/russia/moscow-priority-enrichment-2026-11-09.json";
import southEastEnrichmentNovember9 from "@/data-sources/russia/south-east-enrichment-2026-11-09.json";
import uralNsuEnrichmentNovember9 from "@/data-sources/russia/ural-nsu-enrichment-2026-11-09.json";
import continuationEducationNovember9 from "@/data-sources/russia/continuation-education-2026-11-09.json";
import continuationContactsNovember9 from "@/data-sources/russia/continuation-contacts-2026-11-09.json";
import continuationStructureNovember9 from "@/data-sources/russia/continuation-structure-2026-11-09.json";
import followupRegionalEducationNovember9 from "@/data-sources/russia/followup-regional-education-2026-11-09.json";
import followupCentralEducationNovember9 from "@/data-sources/russia/followup-central-education-2026-11-09.json";
import followupContactsNovember9 from "@/data-sources/russia/followup-contacts-2026-11-09.json";
import moscowOverviewNovember10 from "@/data-sources/russia/moscow-overview-enrichment-2026-11-10.json";
import moscowHseNovember10 from "@/data-sources/russia/moscow-hse-enrichment-2026-11-10.json";
import hseFullEducationNovember16 from "@/data-sources/russia/hse-full-education-2026-11-16.json";
import hseAdditionalEducationNovember18 from "@/data-sources/russia/hse-additional-education-2026-11-18.json";
import moscowMiptNovember10 from "@/data-sources/russia/moscow-mipt-enrichment-2026-11-10.json";
import moscowMisisNovember10 from "@/data-sources/russia/moscow-misis-enrichment-2026-11-10.json";
import moscowRudnNovember10 from "@/data-sources/russia/moscow-rudn-enrichment-2026-11-10.json";
import allHseArchive from "@/data-sources/release/2026-12/evidence/2026-11-16-hse-results-all.json";
import hseCampusServices from "@/data-sources/release/2026-12/evidence/2026-11-16-hse-campus-services.json";
import educationPathways from "@/data-sources/release/2026-12/evidence/2026-11-18-education-pathways.json";
import reaCollegeNovember18 from "@/data-sources/russia/rea-mpek-college-enrichment-2026-11-18.json";
import catalogFillNovember20 from "@/data-sources/russia/fill-2026-11-20.json";
import catalogFillNovember21 from "@/data-sources/russia/fill-2026-11-21.json";
import catalogFillNovember22 from "@/data-sources/russia/fill-2026-11-22.json";
import catalogFillNovember23 from "@/data-sources/russia/fill-2026-11-23.json";
import catalogFillNovember25 from "@/data-sources/russia/fill-2026-11-25.json";
import catalogFillNovember25A01 from "@/data-sources/russia/fill-2026-11-25-a01.json";
import catalogFillNovember25A02 from "@/data-sources/russia/fill-2026-11-25-a02.json";
import catalogFillNovember25A03 from "@/data-sources/russia/fill-2026-11-25-a03.json";
import catalogFillNovember25A04 from "@/data-sources/russia/fill-2026-11-25-a04.json";
import catalogFillNovember25A05 from "@/data-sources/russia/fill-2026-11-25-a05.json";
import catalogFillNovember25A06 from "@/data-sources/russia/fill-2026-11-25-a06.json";
import catalogFillNovember25A07 from "@/data-sources/russia/fill-2026-11-25-a07.json";
import catalogFillNovember25A08 from "@/data-sources/russia/fill-2026-11-25-a08.json";
import catalogFillDecember08A09 from "@/data-sources/russia/fill-2026-12-08-a09.json";
import catalogFillDecember16 from "@/data-sources/russia/fill-2026-12-16.json";
import catalogFillDecember17 from "@/data-sources/russia/fill-2026-12-17.json";
import catalogFillDecember29 from "@/data-sources/russia/fill-2026-12-29.json";
import catalogFillDecember30 from "@/data-sources/russia/fill-2026-12-30.json";
import catalogFillDecember31 from "@/data-sources/russia/fill-2026-12-31.json";
import nizhnyNovgorod from "@/data-sources/russia/fill-2026-12-31-nn.json";
import licenseRegistry from "@/data-sources/russia/license-registry-2026-12-30.json";
import { attachLicenseRegistry } from "@/lib/directory/license-registry";
import admissionFactsData from "@/data-sources/admissions/facts.json";
import mdab from "@/data-sources/release/2026-12/evidence/2026-12-16-mdab-admissions.json";
import { intakeDatesSchema } from "@/lib/admissions/next-intake";
import type { AdmissionFact } from "@/lib/admissions/facts";
import { hsePostgraduateOfferings } from "@/lib/hse-postgraduate-admissions";
import { hseMasterTuition } from "@/lib/hse-admissions";
import type { HseAdmissionResources } from "@/lib/hse-admission-resources";
import type { AdvancedEducationTrack } from "@/lib/education-pathways";

import {
  mergeDirectoryEnrichment,
  type DirectoryDetails,
  type DirectoryEnrichment,
} from "@/lib/directory/model";

export * from "@/lib/directory/model";

const admissionFactsBySlug = new Map<string, AdmissionFact[]>();
for (const fact of admissionFactsData.facts as AdmissionFact[])
  admissionFactsBySlug.set(fact.universitySlug, [
    ...(admissionFactsBySlug.get(fact.universitySlug) ?? []),
    fact,
  ]);

const enrichedProfiles = mergeDirectoryEnrichment(
  [...snapshot.profiles, ...regionalSnapshot.profiles] as DirectoryDetails[],
  [
    ...enrichment.profiles,
    ...regionalEnrichment.profiles,
    ...regionalEnrichmentOctober10.profiles,
    ...moscowEnrichmentOctober10.profiles,
    ...moscowEnrichmentOctober11.profiles,
    ...regionalEnrichmentOctober11.profiles,
    ...moscowEnrichmentOctober20.profiles,
    ...regionalNorthEnrichmentOctober20.profiles,
    ...regionalSouthEnrichmentOctober20.profiles,
    ...moscowEnrichmentOctober22.profiles,
    ...regionalEnrichmentOctober22.profiles,
    ...contactsEnrichmentOctober22.profiles,
    ...regionalEducationOctober25.profiles,
    ...regionalStructureOctober25.profiles,
    ...contactsEnrichmentOctober25.profiles,
    ...coreEnrichmentNovember9.profiles,
    ...moscowEnrichmentNovember9.profiles,
    ...southEastEnrichmentNovember9.profiles,
    ...uralNsuEnrichmentNovember9.profiles,
    ...continuationEducationNovember9.profiles,
    ...continuationContactsNovember9.profiles,
    ...continuationStructureNovember9.profiles,
    ...followupRegionalEducationNovember9.profiles,
    ...followupCentralEducationNovember9.profiles,
    ...followupContactsNovember9.profiles,
    ...moscowOverviewNovember10.profiles,
    ...moscowHseNovember10.profiles,
    ...hseFullEducationNovember16.profiles,
    ...hseAdditionalEducationNovember18.profiles,
    { universitySlug: "hse", offerings: hsePostgraduateOfferings },
    ...reaCollegeNovember18.profiles,
    ...moscowMiptNovember10.profiles,
    ...moscowMisisNovember10.profiles,
    ...moscowRudnNovember10.profiles,
    ...catalogFillNovember20.profiles,
    ...catalogFillNovember21.profiles,
    ...catalogFillNovember22.profiles,
    ...catalogFillNovember23.profiles,
    ...catalogFillNovember25.profiles,
    ...catalogFillNovember25A01.profiles,
    ...catalogFillNovember25A02.profiles,
    ...catalogFillNovember25A03.profiles,
    ...catalogFillNovember25A04.profiles,
    ...catalogFillNovember25A05.profiles,
    ...catalogFillNovember25A06.profiles,
    ...catalogFillNovember25A07.profiles,
    ...catalogFillNovember25A08.profiles,
    ...catalogFillDecember08A09.profiles,
    ...catalogFillDecember16.profiles,
    ...catalogFillDecember17.profiles,
    ...catalogFillDecember29.profiles,
    ...catalogFillDecember30.profiles,
    ...catalogFillDecember31.profiles,
    ...nizhnyNovgorod.profiles,
  ] as DirectoryEnrichment[],
);

export const directoryDetails = attachLicenseRegistry(
  enrichedProfiles,
  licenseRegistry,
)
  .map((profile) =>
    profile.universitySlug === "hse"
      ? {
          ...profile,
          admissionResources: {
            masterTuition: structuredClone(hseMasterTuition),
            archive: structuredClone(
              allHseArchive,
            ) as HseAdmissionResources["archive"],
            services: structuredClone(hseCampusServices),
            pathways: educationPathways.contexts.map((context) => ({
              key: context.key as AdvancedEducationTrack,
              title: `ВШЭ · ${context.title}`,
              priorEducation: context.priorEducation,
              admissionBasis: context.admissionBasis,
              dates: context.dates
                .filter((date) => date.year !== null)
                .map((date) => ({ label: date.label, year: date.year! })),
              notes: context.notes.filter((note) => !note.includes("HTTP 403")),
              sources: structuredClone(context.sources),
            })),
          },
        }
      : profile,
  )
  .map((profile) => {
    // Published admission results and prices (TASK-2026-11-25, step 4).
    const facts = admissionFactsBySlug.get(profile.universitySlug);
    if (profile.universitySlug === mdab.universitySlug) {
      const { sourceId, ...dates } = mdab.intake2027;
      if (sourceId !== "rules2027")
        throw new Error("Проверь источник сроков академии");
      const source = mdab.sources[sourceId];
      return {
        ...profile,
        admissionFacts: facts,
        intakeDates: intakeDatesSchema.parse({
          ...dates,
          sourceUrl: source.url,
          sha256: source.sourceSha256,
        }),
      };
    }
    return facts ? { ...profile, admissionFacts: facts } : profile;
  });
const bySlug = new Map(
  directoryDetails.map((profile) => [profile.universitySlug, profile]),
);

export function getDirectoryDetails(
  slug: string,
): DirectoryDetails | undefined {
  return bySlug.get(slug);
}

export const directoryOfferingCount = directoryDetails.reduce(
  (total, profile) => total + profile.offerings.length,
  0,
);
