import evidence from "@/data-sources/release/2026-12/evidence/2026-12-08-academy-gps-admissions.json";
import { nextIntakeSchema } from "@/lib/admissions/next-intake";

// Правила от 30.10.2026 № 849. В отличие от первой выписки от 8 декабря
// проверен весь PDF. Только ЕГЭ после школы, без ведомственного конкурса.
const reviewed = {
  checkedAt: "2026-12-29T02:47:27Z",
  sha256: "c1aba9af08275a0ca50adb840703b096115c558efd83a7d662a9861dbb82d6c1",
  url: evidence.sources.rules.sourceUrl,
};
const minimums = new Map(
  evidence.examMinimums.ЕГЭ.map(([subject, minimum]) => [
    subject === "Математика (профильная)" ? "Математика" : String(subject),
    minimum,
  ]),
);
const technical = [["Русский язык"], ["Математика"], ["Физика", "Информатика"]];
const fullTime: Record<string, string[][]> = {
  "20.05.01": technical,
  "20.03.01": technical,
  "38.03.04": [["Русский язык"], ["Математика"], ["Обществознание"]],
  "40.05.03": [
    ["Русский язык"],
    ["Обществознание"],
    ["История", "Информатика"],
  ],
};
const partTime: Record<string, string[][]> = {
  "20.05.01": technical,
  "20.03.01": technical,
};
export function gpsPaidIntake(code: string, form: string) {
  const groups =
    form === "Очная"
      ? fullTime[code]
      : form === "Заочная"
        ? partTime[code]
        : undefined;
  if (!groups) return;
  const full = form === "Очная";
  return nextIntakeSchema.parse({
    year: 2027,
    status: "verified",
    funding: "paid",
    path: "ege",
    applicationsOpen: evidence.campaign2027.dates.paidFullTimeApplicationsOpen,
    applicationsClose: full
      ? evidence.campaign2027.dates.paidFullTimeEgeApplicationsClose
      : "2027-08-20",
    requirements: groups.map((group) =>
      group.map((subject) => ({ subject, minimum: minimums.get(subject) })),
    ),
    source: {
      ...reviewed,
      section: `Таблица ${full ? "7, с. 33" : "8, с. 34"}, п. 5.2.2, п. 6.21`,
    },
  });
}
