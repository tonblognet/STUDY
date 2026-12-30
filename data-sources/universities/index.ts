import bgpu from "@/data-sources/release/2026-12/evidence/2026-12-30-russia-21-admissions.json";
import aup from "./moscow-110186/adapter";
import andriaka from "./andriaka/adapter";
import glazunov from "./glazunov/adapter";
import academyGps from "./academy-gps/adapter";
import { faBranchPackages } from "./fa/branch-packages";
import { rgsuBranchPackages } from "./rgsu/branch-packages";
import hse from "./hse/adapter";
import mai from "./mai/adapter";
import mipt from "./mipt/adapter";
import misis from "./misis/adapter";
import mpei from "./mpei/adapter";
import mephi from "./mephi/adapter";
import rudn from "./rudn/adapter";
import ranepa from "./ranepa/adapter";
import msu from "./msu/adapter";
import rea from "./rea/adapter";
import bmstu from "./bmstu/adapter";
import mgimo from "./mgimo/adapter";
import pirogov from "./pirogov/adapter";
import sechenov from "./sechenov/adapter";
import gubkin from "./gubkin/adapter";
import msal from "./msal/adapter";
import muctr from "./muctr/adapter";
import rsuh from "./rsuh/adapter";
import fa from "./fa/adapter";
import mospolytech from "./mospolytech/adapter";
import directory from "../moscow/universities.json";
import { completeRussiaDirectory } from "../../lib/russia-universities";
import { createUniversityAdapter } from "../core/adapter";
import type { University } from "../../lib/data";
import { reviewedFieldDomains } from "../../lib/catalog/directory-sources";
import { getAdmissionCampaign } from "../../lib/university-admission-campaigns";
import humanities from "../release/2026-12/evidence/2026-12-16-moscow-110188-admissions.json";
import { withdrawnWebsite } from "../../lib/website-health";

function reviewedProfileDomains(slug: string): string[] {
  return reviewedFieldDomains(slug);
}

// The parent university publishes a single set of documents for both branches.
const baumanBranchDocuments = [
  "https://api.www.bmstu.ru/file/124642/download",
  "https://api.www.bmstu.ru/file/123748/download",
  "https://api.www.bmstu.ru/file/125049/download",
  "https://api.www.bmstu.ru/file/125395/download",
];

// Only exact documents of the parent institution reviewed for that branch.
// Neither the parent's whole domain nor other branches inherit this exception.
const reviewedDocuments = new Map<string, string[]>();
// The registry lists www.bgpu.ru. The published admission documents are
// served on the apex host. Keep this limited to the inspected pages and PDFs.
reviewedDocuments.set(
  "russia-21",
  Object.values(bgpu.sources)
    .map((s) => s.url)
    .filter((url) => new URL(url).origin === "https://bgpu.ru"),
);
for (const [host, packages] of [
  ["www.fa.ru", faBranchPackages],
  ["rgsu.net", rgsuBranchPackages],
] as const) {
  for (const pkg of packages) {
    const urls = [
      pkg.admissionsUrl,
      ...Object.values(pkg.sources).map((source) => source.url),
    ];
    reviewedDocuments.set(
      pkg.universitySlug,
      urls.filter((url) => new URL(url).origin === "https://" + host),
    );
  }
}

// A withdrawn address replaced by a confirmed one: the current site and the
// official page that names it are sources of the record.
function confirmedWebsiteUrls(slug: string): string[] {
  const confirmed = withdrawnWebsite(slug)?.replacement;
  return confirmed ? [confirmed.website, confirmed.sourceUrl] : [];
}

const programAdapters = [
  hse,
  mai,
  mipt,
  misis,
  mpei,
  mephi,
  rudn,
  ranepa,
  msu,
  rea,
  bmstu,
  mgimo,
  pirogov,
  sechenov,
  gubkin,
  msal,
  muctr,
  rsuh,
  fa,
  mospolytech,
  academyGps,
  glazunov,
  andriaka,
  aup,
];
const directoryRecords = completeRussiaDirectory(
  directory.universities as University[],
);
export const universityAdapters = [
  ...programAdapters.map((adapter) => {
    const record = directoryRecords.find(
      (entry) => entry.slug === adapter.slug,
    );
    if (!record?.directory) return adapter;
    return {
      ...adapter,
      officialDomains: [
        ...new Set([
          ...adapter.officialDomains,
          ...reviewedProfileDomains(adapter.slug),
          new URL(record.directory.sourceUrl).hostname,
          new URL(record.directory.websiteSourceUrl).hostname,
          new URL(record.logoSourceUrl).hostname,
        ]),
      ],
    };
  }),
  ...directoryRecords
    .filter(
      (entry) =>
        !programAdapters.some((adapter) => adapter.slug === entry.slug),
    )
    .map((entry) =>
      createUniversityAdapter({
        slug: entry.slug,
        name: entry.shortName,
        markers: [entry.shortName, entry.name],
        // The admissions office links to a shared drive. Trust only the
        // reviewed documents, never the hosting service or its other users.
        reviewedDocumentUrls:
          entry.slug === humanities.universitySlug
            ? [
                humanities.sources.rules.url,
                humanities.sources.exams.url,
                humanities.sources.limits.url,
                humanities.sources.duration.url,
              ]
            : entry.slug === "russia-14014199" ||
                entry.slug === "russia-10000479"
              ? baumanBranchDocuments
              : reviewedDocuments.get(entry.slug),
        officialDomains: [
          ...new Set(
            [
              entry.website,
              entry.logoSourceUrl,
              entry.factsSourceUrl!,
              entry.directory!.sourceUrl,
              entry.directory!.websiteSourceUrl,
              entry.directory!.addressSourceUrl,
              ...(entry.directory!.listSourceUrl
                ? [entry.directory!.listSourceUrl]
                : []),
              ...(entry.militaryCenterSourceUrl
                ? [entry.militaryCenterSourceUrl]
                : []),
              ...confirmedWebsiteUrls(entry.slug),
            ]
              .map((url) => new URL(url).hostname)
              .concat(reviewedProfileDomains(entry.slug)),
          ),
        ],
        sources: [
          ...Object.entries(
            getAdmissionCampaign(entry.slug)?.sources ?? {},
          ).map(([key, source]) => ({
            category:
              key === "tuition"
                ? ("tuition" as const)
                : key === "budget" || key === "paid"
                  ? ("places" as const)
                  : key === "rules"
                    ? ("rules" as const)
                    : ("exams" as const),
            url: source.url,
            title: source.title,
            year: getAdmissionCampaign(entry.slug)!.year,
            format: source.kind,
          })),
          {
            category: "facts",
            url: entry.directory!.sourceUrl,
            title: "Официальные сведения об организации",
            year: entry.directory!.sourceYear,
            format: entry.directory!.sourceUrl.endsWith(".pdf")
              ? "pdf"
              : "html",
            locator: "Общие сведения",
          },
          {
            category: "facts",
            url:
              withdrawnWebsite(entry.slug)?.replacement?.website ??
              entry.website,
            title: "Официальный сайт",
            year: 2026,
            format: "html",
          },
          ...(entry.logoUrl
            ? [
                {
                  category: "logos" as const,
                  url: entry.logoSourceUrl,
                  title: "Источник символики",
                  year: 2026,
                  format: "html" as const,
                },
              ]
            : []),
        ],
      }),
    ),
];
export const getUniversityAdapter = (slug: string) =>
  universityAdapters.find((adapter) => adapter.slug === slug);
