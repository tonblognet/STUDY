import { z } from "zod";
import type { DirectoryDetails } from "./model";

const source = z
  .object({
    url: z.string().regex(/^https:\/\/islod\.obrnadzor\.gov\.ru\/view\/\d+$/),
    checkedAt: z.iso.datetime(),
    sha256: z.string().regex(/^[0-9a-f]{64}$/),
  })
  .strict();
const monitoringUrl = z
  .string()
  .regex(
    /^https:\/\/monitoring\.miccedu\.ru\/iam\/202[56]\/_vpo\/inst\.php\?id=\d+$/,
  );
const entry = z
  .object({
    universitySlug: z.string().min(1),
    name: z.string().min(1),
    activity: z.enum(["Действует", "Приостановлена полностью", "Не действует"]),
    monitoringName: z.string().min(1),
    monitoring: source.extend({ url: monitoringUrl }),
    parentMonitoringUrl: monitoringUrl.optional(),
    branchDecision: z
      .object({
        source: source.extend({
          url: z
            .string()
            .regex(/^https:\/\/islod\.obrnadzor\.gov\.ru\/branch\/\d+$/),
        }),
        name: z.string().min(1),
        change: z.string().min(1),
        termination: z.string().min(1),
      })
      .strict()
      .optional(),
  })
  .strict();
const registry = z
  .object({
    sha256Basis: z.literal("response-bytes"),
    licenses: z.array(
      z
        .object({
          number: z.string().regex(/^Л035-\d{5}-\d{2}\/\d{8}$/),
          status: z.enum(["Действующая", "Приостановлена полностью"]),
          organizationName: z.string().min(1),
          source,
          entries: z.array(entry).min(1),
        })
        .strict(),
    ),
  })
  .strict();

function legalName(name: string) {
  return name
    .toLowerCase()
    .replaceAll("ё", "е")
    .replace(/[^\p{L}\p{N}]+/gu, "");
}

// Registry URLs can be reassigned. Match the legal name and the monitoring ID
// separately for every branch, including its link back to the license holder.
export function attachLicenseRegistry(
  profiles: DirectoryDetails[],
  data: unknown,
) {
  const bySlug = new Map(
    profiles.map((profile) => [profile.universitySlug, profile]),
  );
  const seen = new Set<string>();
  const numbers = new Set<string>();
  for (const license of registry.parse(data).licenses) {
    const { number, status, source, entries } = license;
    const head = entries[0];
    if (
      numbers.has(number) ||
      legalName(license.organizationName) !== legalName(head.name)
    )
      throw new Error(`Проверь владельца лицензии ${number}`);
    numbers.add(number);
    for (const row of entries) {
      const { universitySlug: slug, activity } = row;
      const profile = bySlug.get(slug);
      const branch = row !== head;
      const inactive = activity === "Не действует";
      const suspended = status === "Приостановлена полностью";
      if (
        !profile ||
        seen.has(slug) ||
        !profile.educationAreas.some(
          (area) =>
            area.sourceUrl === row.monitoring.url.replace("/2026/", "/2025/"),
        ) ||
        legalName(row.name) !== legalName(row.monitoringName) ||
        row.parentMonitoringUrl !==
          (branch ? head.monitoring.url : undefined) ||
        (profile.licenseExtract && profile.licenseExtract.number !== number) ||
        suspended !== (activity === "Приостановлена полностью") ||
        inactive !== Boolean(row.branchDecision) ||
        (inactive && (!branch || row.branchDecision?.name !== row.name))
      )
        throw new Error(`Проверь запись реестра для ${slug}`);
      seen.add(slug);
      bySlug.set(slug, {
        ...profile,
        licenseRegistry: {
          value: inactive ? "inactive" : suspended ? "suspended" : "verified",
          checkedAt: source.checkedAt,
          note: branch
            ? "Статус относится к записи филиала в лицензии головного вуза."
            : "Проверено в реестре лицензий Рособрнадзора.",
        },
        licenseExtract: {
          number,
          statusAsPublished: branch ? activity : status,
          asOf: source.checkedAt.slice(0, 10),
          sourceUrl: source.url,
          checkedAt: source.checkedAt,
          sourceKind: "html",
          sourceSha256: source.sha256,
        },
      });
    }
  }
  return Array.from(bySlug.values());
}
