import evidence from "@/data-sources/release/2026-12/evidence/2026-12-30-ranepa-dates-2027.json";
import { examDate } from "./ege-2027";

export const ranepaLocations = [
  { universitySlug: evidence.universitySlug, city: "Москва" },
  ...evidence.branchDirectory.rows,
];

export const ranepaSources = evidence.sources;
export const ranepaException = evidence.exceptions.find(
  (row) =>
    row.campus &&
    row.status === "verified" &&
    row.year === evidence.year &&
    row.intake === false,
);

// These dates cover the institution. A document submission office does not
// prove that any given program or funding option is available in that city.
export function ranepaDeadlines({
  funding,
  additional = false,
}: { funding?: string; additional?: boolean } = {}) {
  return evidence.deadlines
    .filter(
      (row) =>
        row.year === evidence.year &&
        row.status === "verified" &&
        row.source === "dates" &&
        !!row.conditional === additional &&
        (!funding || row.funding === funding),
    )
    .map((row) => {
      const title =
        row.funding === "budget"
          ? row.conditional
            ? "Бюджет при объявлении допнабора"
            : "Бюджет"
          : "Договор";
      const documents = `С ${examDate(row.start)}. С испытаниями вуза до ${examDate(row.internalAndAdditionalExams)}, без них до ${examDate(row.egeOnly)}. В последний день до ${row.applicationsCloseTime} мск.`;
      const enrollment = row.mainConsent
        ? `Согласие на основном этапе до ${row.consentCloseTime} мск ${examDate(row.mainConsent)}. Приказ ${examDate(row.mainOrder)}.`
        : `Заключение договора до ${examDate(row.contract!)}. Приказ ${examDate(row.mainOrder)}.`;
      return { title, documents, enrollment, funding: row.funding };
    });
}
