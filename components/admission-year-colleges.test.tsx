import { renderToStaticMarkup } from "react-dom/server";
import { expect, it, vi } from "vitest";
import AdmissionYear from "@/app/admissions/2027/page";

vi.mock("@/lib/catalog/server", () => ({
  getCatalog: async () => ({
    universities: [],
    programs: [],
    directoryDetails: [],
  }),
}));

vi.mock("@/lib/colleges/admissions", async (importOriginal) => {
  const actual =
    await importOriginal<typeof import("@/lib/colleges/admissions")>();
  const source = {
    url: "https://mo.mosreg.ru/download/document/18347761#page=16",
  };
  return {
    ...actual,
    collegePlansForYear: () => [
      ...Array.from({ length: 5 }, (_, i) => ({
        college: { region: "Область с филиалом", slug: "sample-" + i },
        plan: {
          source,
          groups: [
            {
              afterGrade: null,
              budgetPlaces: 10,
              campus: i === 0 ? "Филиал" : null,
            },
          ],
        },
      })),
      {
        college: {
          slug: "test",
          name: "Техникум",
          city: "Город регистрации",
          region: "Область приёма",
        },
        plan: {
          source,
          groups: [
            { afterGrade: 9, budgetPlaces: 15 },
            { afterGrade: 11, budgetPlaces: null },
            { afterGrade: null, budgetPlaces: 25 },
            { afterGrade: null, budgetPlaces: 50 },
          ],
        },
      },
    ],
  };
});

it("суммарные места без класса могут относиться к известному филиалу", async () => {
  const html = renderToStaticMarkup(
    await AdmissionYear({ searchParams: Promise.resolve({}) }),
  );
  const row = html
    .split("Область с филиалом · 5 колледжей")[1]
    .split("</li>")[0];
  expect(row).toContain("Без деления по классам · мест на бюджете 50");
});

it("отдельный колледж показывает общий план без переноса мест на город или класс", async () => {
  const html = renderToStaticMarkup(
    await AdmissionYear({ searchParams: Promise.resolve({}) }),
  );
  const row = html
    .split("/colleges/test?year=2027#admissions")[1]
    .split("</li>")[0];
  expect(row).toContain("После 9 класса · мест на бюджете 15");
  expect(row).toContain("Без деления по классам · мест на бюджете 75");
  expect(row).not.toContain("После 11 класса");
  expect(row).toContain("Область приёма");
  expect(row).not.toContain("Город регистрации");
  expect(row).toContain("18347761#page=16");
});
