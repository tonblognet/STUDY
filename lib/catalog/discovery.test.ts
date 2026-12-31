import { describe, expect, it } from "vitest";
import { GET } from "@/app/api/catalog/suggest/route";
import { exactLocation, locationChoices, universityRegion } from "./locations";
import {
  filterSearchIndex,
  parseSearchQuery,
  searchHref,
  summarizeSearchRows,
  type IndexedRow,
} from "./search";
import { catalogSuggestions } from "./suggestions";
import { bookmarkHref, bookmarkKey } from "@/lib/user-state/bookmarks";

const row = (
  universitySlug: string,
  id: number,
  title = "Лингвистика",
): IndexedRow => ({
  id: String(id),
  code: "45.03.02",
  title,
  titleText: title.toLowerCase(),
  text: `45.03.02 ${title.toLowerCase()}`,
  kind: "listing",
  universitySlug,
  universityName: universitySlug,
  city: universitySlug === "a" ? "Москва" : "Химки",
  region: universitySlug === "a" ? "" : "Московская область",
  href: `/universities/${universitySlug}`,
  group: "45",
  level: "bachelor",
  forms: ["full"],
  duration: null,
  profile: null,
  budget: null,
  paid: null,
  sourceUrl: "https://example.edu/sveden/education",
  sourceYear: 2026,
  checkedAt: "2026-12-01",
});

const rows = [
  row("a", 1),
  row("b", 2),
  row("b", 3, "Прикладная лингвистика"),
  row("c", 4, "Перевод"),
];

const index: Parameters<typeof filterSearchIndex>[0] = {
  rows,
  universities: new Map(),
  cities: [
    ["Москва", 1],
    ["Химки", 3],
  ],
  regions: [["Московская область", 3]],
};

describe("поиск направления и места обучения", () => {
  it("оставляет места в поиске, а примеры с проходными баллами выбирает по всему индексу", () => {
    const score = { year: 2025, min: 240, max: 240 };
    const entries: IndexedRow[] = [
      ...Array.from({ length: 21 }, (_, id) => ({
        ...row("a", id),
        budget: { places: { year: 2026, value: 10 } },
        paid: { score },
      })),
      { ...row("b", 21), level: "master", budget: { score } },
      ...[22, 23, 24, 25].map((id) => ({ ...row("c", id), budget: { score } })),
    ];
    const result = filterSearchIndex(
      { ...index, rows: entries },
      parseSearchQuery({ level: "bachelor", funding: "budget" }),
    );
    expect(result.matched).toBe(25);
    expect(
      summarizeSearchRows(entries).examples.map((item) => item.id),
    ).toEqual(["22", "23", "24"]);
    expect(summarizeSearchRows(result.rows).examples).toEqual([]);
  });

  it("предлагает город и область отдельно, учитывает ё и регистр", () => {
    const options = locationChoices(
      "Мос",
      ["Москва", "Долгопрудный"],
      ["Московская область"],
    );
    expect(options.map(({ label }) => label)).toEqual([
      "Москва",
      "Московская область",
    ]);
    expect(locationChoices("оре", ["Орёл"], [])[0].label).toBe("Орёл");
    expect(locationChoices("  ", ["Москва"], [])).toEqual([]);
  });

  it("распознаёт название без типа поселения только при однозначном совпадении", () => {
    expect(exactLocation(" тонкино ", ["пгт. Тонкино"], [])).toBe(
      "пгт. Тонкино",
    );
    expect(exactLocation("Тонки", ["пгт. Тонкино"], [])).toBeUndefined();
    expect(exactLocation("Орёл", ["с. Орел", "д. Орёл"], [])).toBeUndefined();
    expect(exactLocation("Орел", ["с. Орел", "Орёл"], [])).toBe("Орёл");
    expect(exactLocation("г.Москва", [], ["г.Москва"])).toBe("г.Москва");
  });

  it("берёт область из явного адреса, если её нет в справочнике", () => {
    expect(
      universityRegion({ address: "141701, Московская обл, г Долгопрудный" }),
    ).toBe("Московская область");
    expect(universityRegion({ address: "г Москва, ул Московская" })).toBe("");
  });

  it("закладка открывает один код аспирантуры, в том числе в составных записях", () => {
    const saved = {
      kind: "direction",
      code: "1.3.1.",
      title: "Физика",
    } as const;
    const entries = ["1.3.10", "1.3.1", "1.3.1. / 1.3.4.", "1.3.15."].map(
      (code, id) => ({
        ...row("университет-" + id, id),
        code,
        text: code,
      }),
    );
    const url = new URL(bookmarkHref(saved), "https://example.test");
    const result = filterSearchIndex(
      { ...index, rows: entries },
      parseSearchQuery(Object.fromEntries(url.searchParams)),
    );
    expect(result.rows.map((r) => r.code).sort()).toEqual([
      "1.3.1",
      "1.3.1. / 1.3.4.",
    ]);
    expect(bookmarkKey(saved)).toBe(bookmarkKey({ ...saved, code: "1.3.1" }));
    expect(
      filterSearchIndex(
        { ...index, rows: entries },
        parseSearchQuery({ q: "1.3.1." }),
      ).matched,
    ).toBe(2);
    expect(
      filterSearchIndex(
        { ...index, rows: entries },
        parseSearchQuery({ q: "1.3." }),
      ).matched,
    ).toBe(4);
    expect(
      filterSearchIndex(index, parseSearchQuery({ q: "45.03.0" })).matched,
    ).toBe(4);
  });

  it("группирует вузы до пагинации и считает совпадающие программы", () => {
    const result = filterSearchIndex(
      index,
      parseSearchQuery({ q: "лингвистика", view: "universities" }),
    );
    expect(result.rows.map((r) => r.universitySlug)).toEqual(["a", "b"]);
    expect(result.universityCounts.get("b")).toBe(2);
    expect(result.matched).toBe(2);
    const many = Array.from({ length: 42 }, (_, i) =>
      row(String(Math.floor(i / 2)), i),
    );
    const last = filterSearchIndex(
      { ...index, rows: many },
      parseSearchQuery({ view: "universities", page: "2" }),
    );
    expect(last.rows).toHaveLength(1);
    expect(last.matched).toBe(21);
  });

  it("не смешивает столицу и область, сохраняет фильтры в ссылках", () => {
    const query = parseSearchQuery({
      region: "Московская область",
      level: "bachelor",
      view: "universities",
    });
    const result = filterSearchIndex(index, query);
    expect(result.rows.map((r) => r.universitySlug)).toEqual(["b", "c"]);
    expect(result.cities).toEqual(index.cities);
    const link = new URL(searchHref(query), "http://localhost");
    expect(parseSearchQuery(Object.fromEntries(link.searchParams))).toEqual(
      query,
    );
    expect(parseSearchQuery({ view: "<bad>" }).view).toBe("");
  });

  it("ранжирует точные совпадения, убирает повторы, не присылает строки индекса", () => {
    const schools = [
      {
        name: "Университет лингвистики",
        slug: "a",
        shortName: "УЛ",
        city: "Москва",
      },
    ];
    const matches = catalogSuggestions("лингвист", schools, "Вуз", rows);
    expect(matches.map((item) => item.label)).toEqual([
      "Лингвистика",
      "Прикладная лингвистика",
      "Университет лингвистики",
    ]);
    expect(matches[0]).not.toHaveProperty("sourceUrl");
    expect(catalogSuggestions("УЛ", schools, "Вуз")[0]).toMatchObject({
      slug: "a",
    });
    expect(catalogSuggestions("45.03", schools, "Вуз", rows)[0]).toMatchObject({
      query: "45.03.02",
    });
  });

  it("поднимает аббревиатуру вуза и не повторяет названия по годам набора", () => {
    const schools = [
      {
        name: "Высшая школа экономики",
        slug: "hse",
        shortName: "ВШЭ",
        city: "Москва",
      },
    ];
    const programs = [
      ...rows,
      row("a", 5, "Лингвистика (2026 г.н.)"),
      row("b", 6, "Лингвистика."),
      row("b", 7, "Совместная программа ВШЭ"),
    ];
    expect(
      catalogSuggestions("ВШЭ", schools, "Вуз", programs)[0],
    ).toMatchObject({ slug: "hse" });
    expect(
      catalogSuggestions("лингвисти", schools, "Вуз", programs),
    ).toHaveLength(2);
  });

  it("отвергает слишком длинные запросы и неизвестные каталоги до загрузки индекса", async () => {
    for (const params of [
      "q=a",
      "q=abc&scope=unknown",
      "q=" + "a".repeat(121),
    ]) {
      const response = await GET(
        new Request(`http://localhost/api/catalog/suggest?${params}`),
      );
      expect(response.status).toBe(400);
    }
  });
});
