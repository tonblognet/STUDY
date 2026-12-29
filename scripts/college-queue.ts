import { readFileSync, writeFileSync } from "node:fs";
import {
  branchesByHead,
  collegeEntries,
  outsideCatalog,
  unresolved,
} from "../lib/colleges/directory";
import { collegeProfiles } from "../lib/colleges/profiles";

const { regions } = JSON.parse(
  readFileSync("data-sources/colleges/collection-report-2025.json", "utf8"),
) as {
  regions: { name: string; sourceUrl: string }[];
};
const { reports } = JSON.parse(
  readFileSync("data-sources/colleges/moscow-pilot-report.json", "utf8"),
) as {
  reports: { slug: string; status: string }[];
};
const statusLabels: Record<string, string> = {
  ok: "контакты и перечень",
  partial: "частично",
  unreachable: "сайт не ответил",
  sveden_not_found: "раздел не найден",
  blocked: "доступ ограничен или другой домен",
  no_microdata: "микроразметка не найдена",
  no_website: "сайт не указан",
  tls_untrusted: "ошибка TLS",
  error: "ошибка сборщика",
};
const checked = new Map(
  reports.map(({ slug, status }) => [slug, statusLabels[status] ?? status]),
);
// Later regional reviews can also fill gaps left by the Moscow pilot.
for (const { slug, contacts, programs } of collegeProfiles) {
  const sections = [];
  if (contacts.telephone || contacts.email) sections.push("контакты");
  if (programs.length) sections.push("перечень");
  if (sections.length) checked.set(slug, sections.join(" и "));
}
const lines = [
  "# Очередь наполнения колледжей СПО",
  "",
  "Регионы идут в порядке мониторинга 2025. В каждом регионе сначала идут",
  "колледжи без найденных филиалов, затем головные колледжи и их филиалы.",
  "Связь с головной организацией берётся из карточки мониторинга.",
  "Статусы отражают опубликованные профили. Для остальных московских колледжей",
  "сохранены результаты [пилота](../../data-sources/colleges/moscow-pilot-report.json).",
  "Следующая партия — первый регион со статусом «ждёт».",
  "",
];
const line = (row: { slug: string; name: string }) =>
  `- \`${row.slug}\` ${row.name.replace(/\s+/g, " ").trim()} · ${checked.get(row.slug) ?? "ждёт"}`;
for (const region of regions) {
  lines.push(`## ${region.name}`, "");
  const entries = collegeEntries.filter((row) => row.region === region.name);
  if (!entries.length) {
    lines.push(
      `[В региональной таблице нет самостоятельных колледжей](${region.sourceUrl}).`,
      "",
    );
    continue;
  }
  lines.push(
    ...entries.filter((row) => !branchesByHead.has(row.slug)).map(line),
    "",
  );
  const heads = entries.filter((row) => branchesByHead.has(row.slug));
  if (heads.length) {
    lines.push("### Головные колледжи и их филиалы", "");
    for (const head of heads) {
      lines.push(
        line(head),
        ...(branchesByHead.get(head.slug) ?? []).map(
          (branch) => `  ${line(branch)}`,
        ),
      );
    }
    lines.push("");
  }
}

for (const [title, rows] of [
  ["Сверить головную организацию", unresolved],
  ["Головная организация вне справочника колледжей", outsideCatalog],
] as const) {
  lines.push(
    `## ${title}`,
    "",
    ...rows.map(
      (entry) =>
        `- [${entry.slug}](${entry.directory.sourceUrl}) ${entry.name} · ${entry.region}`,
    ),
    "",
  );
}

writeFileSync("docs/catalog-fill/COLLEGES-QUEUE.md", lines.join("\n"));
