import { describe, expect, it, vi } from "vitest";
import type { AdmissionFact } from "@/lib/admissions/facts";
import type {
  DirectoryDetails,
  UniversityOffering,
} from "@/lib/directory/model";
import { baselineCatalog } from "./baseline";
import { directionGroupOf, directionGroups } from "./direction-groups";
import { externalizeOfferings } from "./offering-sets";
import {
  campaignRow,
  prepare,
  filterSearchIndex,
  parseSearchQuery,
  searchHref,
  searchIndex,
  warmPublishedSearch,
} from "./search";
import {
  buildSearchRows,
  listingFormKeys,
  listingLevel,
  packSearchRows,
  unpackSearchRows,
} from "./search-index";

const read = vi.hoisted(() => vi.fn());
const published = vi.hoisted(() => vi.fn());
vi.mock("./service", () => ({ readPublishedCatalog: published }));
vi.mock("@/db", () => ({ prisma: { $queryRaw: read } }));

const offering = (
  patch: Partial<UniversityOffering> & Pick<UniversityOffering, "id">,
): UniversityOffering => ({
  code: "45.03.02",
  title: "Лингвистика",
  profile: null,
  level: "Бакалавриат",
  forms: "Очная",
  duration: "4 года",
  admissionsStatus: "pending_review",
  sourceUrl: "https://example.edu/sveden/education",
  sourceYear: 2026,
  checkedAt: "2026-11-20T10:00:00.000Z",
  sourceSha256: "0".repeat(64),
  ...patch,
});

const fact = (patch: Partial<AdmissionFact>): AdmissionFact => ({
  id: Math.random().toString(16).slice(2),
  universitySlug: "sample",
  year: 2025,
  kind: "passing_score",
  funding: "budget",
  competition: null,
  stage: null,
  code: "45.03.02",
  label: "Лингвистика",
  form: null,
  campus: null,
  value: 250,
  unit: "points",
  period: null,
  note: null,
  source: {
    url: "https://example.edu/results",
    checkedAt: "2026-11-20T10:00:00.000Z",
    sha256: null,
    section: null,
  },
  ...patch,
});

describe("listing level and forms", () => {
  it("reads a single named level from the published label", () => {
    expect(listingLevel("Высшее образование — бакалавриат")).toBe("bachelor");
    expect(listingLevel("Специалитет")).toBe("specialist");
    for (const code of ["09.03.01", "38.05.02"]) {
      expect(listingLevel("Базовое высшее образование", code)).toBe("basic");
    }
    expect(listingLevel("высшее образование – магистратура")).toBe("master");
    expect(listingLevel("Среднее профессиональное образование")).toBe(
      "college",
    );
    expect(listingLevel("Ординатура")).toBe("residency");
    expect(listingLevel("Повышение квалификации")).toBe("other");
  });

  it("resolves a combined statutory label by the level pair of the code", () => {
    const combined = "Высшее образование — специалитет, магистратура";
    expect(listingLevel(combined, "38.04.01")).toBe("master");
    expect(listingLevel(combined, "38.05.01")).toBe("specialist");
    expect(listingLevel(combined, "Код не указан")).toBe("other");
    expect(
      listingLevel(
        "Высшее образование — подготовка кадров высшей квалификации",
        "31.08.01",
      ),
    ).toBe("residency");
    expect(listingLevel("высшее образование", "5.1.1")).toBe("postgraduate");
  });

  it("recognises every form written in one cell", () => {
    expect(listingFormKeys("Очная")).toEqual(["full"]);
    expect(
      listingFormKeys("очная, очно-заочная, заочная формы обучения"),
    ).toEqual(["full", "part", "distance"]);
    expect(listingFormKeys("Очная Заочная")).toEqual(["full", "distance"]);
    expect(listingFormKeys("Очно-заочная")).toEqual(["part"]);
    expect(listingFormKeys("Онлайн синхронный")).toEqual(["online"]);
    expect(listingFormKeys(null)).toEqual([]);
  });
});

describe("search rows", () => {
  const catalog = baselineCatalog();
  it("не предлагает договор по архивному проходному при нуле мест в новом плане", () => {
    const p = catalog.programs.find((p) => p.slug === "spbu-45-03-02-5195")!;
    expect(p.paidPassingHistory?.length).toBeGreaterThan(0);
    const [row] = buildSearchRows(
      { ...catalog, programs: [p], directoryDetails: [] },
      [],
    );
    expect(row.paid).toBeNull();
    expect(row.budget?.places?.value).toBe(5);
  });
  it("выбирает кампус программы, даже когда головной вуз в другом городе", () => {
    const programs = catalog.programs.filter((p) => p.universitySlug === "hse");
    const rows = buildSearchRows(
      { ...catalog, programs, directoryDetails: [] },
      [],
    );
    const index = prepare(rows, catalog);
    for (const city of [
      "Пермь",
      "Москва",
      "Санкт-Петербург",
      "Нижний Новгород",
    ]) {
      const actual = filterSearchIndex(index, parseSearchQuery({ city }));
      const expected = programs.filter((p) => p.campus === city);
      expect(expected.length).toBeGreaterThan(0);
      expect(actual.matched).toBe(expected.length);
      expect(actual.rows.every((row) => row.city === city)).toBe(true);
    }
  });
  const university = catalog.universities.find((row) => row.directory)!;
  const details: DirectoryDetails = {
    ...catalog.directoryDetails.find(
      (row) => row.universitySlug === university.slug,
    )!,
    universitySlug: "sample",
    offerings: [],
    offeringSet: undefined,
    admissionResources: undefined,
    admissionFacts: [
      fact({ year: 2024, value: 240 }),
      fact({ year: 2025, value: 250 }),
      fact({ year: 2025, value: 271, label: "Лингвистика, второй профиль" }),
      fact({
        funding: "paid",
        kind: "tuition",
        unit: "rub",
        period: "year",
        value: 390000,
        year: 2026,
      }),
      fact({
        funding: "paid",
        kind: "tuition",
        unit: "rub",
        period: "semester",
        value: 1,
      }),
    ],
  };
  const rows = buildSearchRows(
    {
      programs: [],
      universities: [{ ...university, slug: "sample" }],
      directoryDetails: [details],
    },
    [
      {
        universitySlug: "sample",
        offerings: [
          offering({ id: "a", forms: "Очная" }),
          offering({ id: "b", forms: "Заочная", sourceYear: 2025 }),
          offering({
            id: "c",
            code: "09.03.01",
            title: "Информатика",
            sourceYear: null,
          }),
          offering({ id: "d", profile: "Перевод", forms: null }),
        ],
      },
      {
        universitySlug: "unknown-university",
        offerings: [offering({ id: "x" })],
      },
    ],
  );

  it("merges rows that differ only by form and keeps the newest source year", () => {
    expect(rows).toHaveLength(3);
    const merged = rows.find((row) => row.id === "l:sample:a")!;
    expect(merged.forms).toEqual(["full", "distance"]);
    expect(merged.sourceYear).toBe(2026);
    expect(rows.find((row) => row.profile === "Перевод")?.forms).toEqual([]);
  });

  it("summarises published results of the same code without inventing values", () => {
    const merged = rows.find((row) => row.id === "l:sample:a")!;
    expect(merged.budget).toEqual({
      score: { year: 2025, min: 250, max: 271 },
    });
    // A price per semester is not an annual tuition.
    expect(merged.paid).toEqual({
      tuition: { year: 2026, min: 390000, max: 390000 },
    });
    const other = rows.find((row) => row.code === "09.03.01")!;
    expect(other.budget).toBeNull();
    expect(other.paid).toBeNull();
    expect(other.sourceYear).toBeNull();
  });

  it("refuses incomplete PostgreSQL sets and rebuilds on the next request", async () => {
    const listings = [
      offering({ id: "a" }),
      offering({ id: "b", forms: "Заочная" }),
    ];
    const { snapshot, sets } = externalizeOfferings({
      ...catalog,
      programs: [],
      universities: [{ ...university, slug: "sample" }],
      directoryDetails: [{ ...details, offerings: listings }],
    });
    const source = {
      snapshot,
      revisionId: "query-test",
      publishedAt: new Date().toISOString(),
    };
    const stored = (data: typeof listings) => [
      {
        setDigest: sets[0].digest,
        data: JSON.stringify(data),
      },
    ];
    read
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce(stored(listings.slice(0, 1)))
      .mockResolvedValueOnce(stored([...listings].reverse()))
      .mockResolvedValueOnce(stored(listings));
    vi.stubEnv("CATALOG_STORAGE", "database");
    try {
      published.mockResolvedValue(source);
      expect(await warmPublishedSearch("older-revision")).toBe(false);
      expect(read).not.toHaveBeenCalled();
      await expect(
        warmPublishedSearch(source.revisionId),
      ).rejects.toMatchObject({ status: 503 });
      await expect(searchIndex(source)).rejects.toMatchObject({ status: 503 });
      await expect(searchIndex(source)).rejects.toMatchObject({ status: 503 });
      const [warmed, index, parallel] = await Promise.all([
        warmPublishedSearch(source.revisionId),
        searchIndex(source),
        searchIndex(source),
      ]);
      expect(warmed).toBe(true);
      expect(parallel).toBe(index);
      expect(index.rows).toMatchObject([
        { id: "l:sample:a", forms: ["full", "distance"] },
      ]);
      expect(await searchIndex(source)).toBe(index);
      expect(read).toHaveBeenCalledTimes(4);
    } finally {
      vi.unstubAllEnvs();
    }
  });

  it("warms the offering sets from the same client as the head", async () => {
    const { snapshot, sets } = externalizeOfferings({
      ...catalog,
      programs: [],
      universities: [{ ...university, slug: "sample" }],
      directoryDetails: [
        { ...details, offerings: [offering({ id: "local" })] },
      ],
    });
    const query = vi
      .fn()
      .mockResolvedValue([
        { setDigest: sets[0].digest, data: JSON.stringify(sets[0].offerings) },
      ]);
    published.mockResolvedValue({ snapshot, revisionId: "local" });
    const client = { $queryRaw: query } as unknown as NonNullable<
      Parameters<typeof warmPublishedSearch>[1]
    >;
    expect(await warmPublishedSearch("local", client)).toBe(true);
    expect(query).toHaveBeenCalledTimes(1);
    expect(published).toHaveBeenCalledWith(client);
  });

  it("survives the stored form unchanged", () => {
    expect(unpackSearchRows(packSearchRows(rows))).toEqual(rows);
    expect(packSearchRows(rows).urls).toEqual([
      "https://example.edu/sveden/education",
    ]);
  });

  it("rechecks the index for a restored snapshot with the same revision ID", async () => {
    const source = (id: string) => {
      const { snapshot, sets } = externalizeOfferings({
        ...catalog,
        programs: [],
        universities: [{ ...university, slug: "sample" }],
        directoryDetails: [{ ...details, offerings: [offering({ id })] }],
      });
      read.mockResolvedValueOnce([
        {
          setDigest: sets[0].digest,
          data: JSON.stringify(sets[0].offerings),
        },
      ]);
      return {
        snapshot,
        revisionId: "restored",
        publishedAt: new Date().toISOString(),
      };
    };
    vi.stubEnv("CATALOG_STORAGE", "database");
    try {
      const first = source("before");
      const restored = source("after");
      const old = await searchIndex(first);
      const fresh = await searchIndex(restored);
      expect(fresh.rows.map((r) => r.id)).toEqual(["l:sample:after"]);
      expect(old.rows.map((r) => r.id)).toEqual(["l:sample:before"]);
      expect(await searchIndex(first)).toBe(old);
    } finally {
      vi.unstubAllEnvs();
      read.mockReset();
    }
  });

  it("discards earlier batches if a later set has a different digest", async () => {
    const first = Array.from({ length: 10_000 }, (_, i) =>
      offering({ id: String(i) }),
    );
    const last = [offering({ id: "tail" })];
    const { snapshot, sets } = externalizeOfferings({
      ...catalog,
      programs: [],
      universities: ["sample", "second"].map((slug) => ({
        ...university,
        slug,
      })),
      directoryDetails: [
        { ...details, offerings: first },
        { ...details, universitySlug: "second", offerings: last },
      ],
    });
    const source = {
      snapshot,
      revisionId: "batched",
      publishedAt: new Date().toISOString(),
    };
    const stored = sets.map(({ digest, offerings }) => [
      { setDigest: digest, data: JSON.stringify(offerings) },
    ]);
    read
      .mockReset()
      .mockResolvedValueOnce(stored[0])
      .mockResolvedValueOnce([
        {
          ...stored[1][0],
          data: JSON.stringify([{ ...last[0], sourceYear: 2020 }]),
        },
      ])
      .mockResolvedValueOnce(stored[0])
      .mockResolvedValueOnce(stored[1]);
    vi.stubEnv("CATALOG_STORAGE", "database");
    try {
      await expect(searchIndex(source)).rejects.toMatchObject({ status: 503 });
      const [a, b] = await Promise.all([
        searchIndex(source),
        searchIndex(source),
      ]);
      expect(a).toBe(b);
      expect(a.rows.map((row) => row.id).sort()).toEqual([
        "l:sample:0",
        "l:second:tail",
      ]);
      expect(read).toHaveBeenCalledTimes(4);
    } finally {
      vi.unstubAllEnvs();
      read.mockReset();
    }
  });

  it("keeps the original Russian order for equivalent titles and separate forms for each row", () => {
    const universities = [
      { ...university, slug: "sample", shortName: "Я" },
      { ...university, slug: "second", shortName: "А" },
    ];
    const source = { universities, programs: [], directoryDetails: [] };
    const entries = buildSearchRows(source, [
      {
        universitySlug: "sample",
        offerings: [
          offering({
            id: "m",
            code: "01.04.01",
            level: "Высшее образование",
            title: "Йога",
          }),
          offering({
            id: "b",
            code: "01.03.01",
            level: "Высшее образование",
            title: "Анализ",
          }),
        ],
      },
      {
        universitySlug: "second",
        offerings: [offering({ id: "s", title: "И\u0306ога" })],
      },
    ]);
    expect(entries.map((row) => row.level)).toEqual([
      "master",
      "bachelor",
      "bachelor",
    ]);
    expect(entries[0].forms).not.toBe(entries[1].forms);
    expect(prepare(entries, source).rows.map((row) => row.id)).toEqual([
      "l:sample:b",
      "l:second:s",
      "l:sample:m",
    ]);
  });

  it("отбирает программы по году условий без старых мест, цен и результатов", () => {
    const program = catalog.programs.find(
      (p) =>
        p.nextIntake?.year === 2027 &&
        p.nextIntake.funding === "paid" &&
        p.nextIntake.places === undefined,
    )!;
    const source = buildSearchRows(
      { ...catalog, programs: [program], directoryDetails: [] },
      [],
    )[0];
    const row = {
      ...source,
      href: "/programs/" + program.slug,
      city: "",
      region: "",
      universityName: "",
      group: "",
      titleText: "",
      text: "",
    };
    expect(campaignRow(row, "2026")).toBe(row);
    expect(campaignRow(row, "2027")).toMatchObject({
      budget: null,
      paid: {},
      sourceYear: 2027,
      sourceUrl: program.nextIntake!.source.url,
      href: row.href + "#next-intake",
    });
    expect(campaignRow(row, "2027")?.paid).toEqual({});
    const withPlaces = (places: number) =>
      campaignRow(
        {
          ...row,
          nextIntake: { ...row.nextIntake!, places },
        },
        "2027",
      );
    expect(withPlaces(0)).toBeNull();
    expect(withPlaces(11)?.paid).toEqual({ places: { year: 2027, value: 11 } });
    const kaliningrad = catalog.programs.find(
      (p) => p.slug === "kiu-38-03-04-evening",
    )!;
    const [published] = buildSearchRows(
      { ...catalog, programs: [kaliningrad], directoryDetails: [] },
      [],
    );
    expect(campaignRow({ ...row, ...published }, "2027")?.paid).toEqual({
      places: { year: 2027, value: 39 },
    });
    expect(campaignRow(row, "2028")).toBeNull();
    expect(campaignRow({ ...row, kind: "listing" }, "2026")).toBeNull();
    expect(
      searchHref(parseSearchQuery({ year: "2027", funding: "paid" })),
    ).toBe("/programs?year=2027&funding=paid");
  });

  it("сохраняет заочную форму перечня при наличии конкурса только на очную", () => {
    const row = {
      ...catalog.programs[0],
      universitySlug: "sample",
      code: "45.03.02",
      level: "Бакалавриат" as const,
      form: "Очная" as const,
    };
    const results = buildSearchRows(
      {
        programs: [row],
        universities: [{ ...university, slug: "sample" }],
        directoryDetails: [details],
      },
      [
        {
          universitySlug: "sample",
          offerings: [
            offering({ id: "same" }),
            offering({ id: "other", forms: "Очная, заочная" }),
          ],
        },
      ],
    );
    expect(results).toHaveLength(2);
    expect(results[1]).toMatchObject({
      kind: "listing",
      forms: ["distance"],
      budget: null,
      paid: null,
    });
  });

  it("covers the whole repository catalog once, programs first by reference", () => {
    const { snapshot, sets } = externalizeOfferings(catalog);
    const all = buildSearchRows(snapshot, sets);
    // «Проверено» follows the editors' review of the card, nothing else.
    const reviewed = catalog.programs.filter(
      (program) => program.trust.status === "verified",
    );
    expect(
      all
        .filter((row) => row.verified)
        .map((row) => row.id)
        .sort(),
    ).toEqual(reviewed.map((program) => `p:${program.slug}`).sort());
    expect(all.some((row) => row.verified && row.kind !== "program")).toBe(
      false,
    );
    expect(all.filter((row) => row.kind === "program")).toHaveLength(
      catalog.programs.length,
    );
    expect(new Set(all.map((row) => row.id)).size).toBe(all.length);
    const slugs = new Set(catalog.universities.map((row) => row.slug));
    expect(all.every((row) => slugs.has(row.universitySlug))).toBe(true);
    // A direction with its own program page is not repeated as a bare listing.
    const programKeys = new Set(
      all
        .filter((row) => row.kind === "program")
        .flatMap((row) =>
          row.forms.map(
            (form) => `${row.universitySlug}|${row.code}|${row.level}|${form}`,
          ),
        ),
    );
    expect(
      all.some(
        (row) =>
          row.kind === "listing" &&
          row.forms.some((form) =>
            programKeys.has(
              `${row.universitySlug}|${row.code}|${row.level}|${form}`,
            ),
          ),
      ),
    ).toBe(false);
  }, 60_000);
});

describe("search address", () => {
  it("keeps only known filter values", () => {
    const query = parseSearchQuery({
      q: "  лингвистика ",
      level: "master",
      form: "evil",
      funding: "budget",
      group: "45",
      page: "3",
      detailed: "1",
    });
    expect(query).toMatchObject({
      q: "лингвистика",
      level: "master",
      form: "",
      funding: "budget",
      group: "45",
      page: 3,
      detailed: true,
    });
    expect(parseSearchQuery({ group: "4x", page: "0" })).toMatchObject({
      group: "",
      page: 1,
    });
  });

  it("opens old track links on the matching level", () => {
    expect(parseSearchQuery({ track: "college" }).level).toBe("college");
    expect(parseSearchQuery({ track: "aspirantura" }).level).toBe(
      "postgraduate",
    );
    expect(parseSearchQuery({ track: "master", level: "bachelor" }).level).toBe(
      "bachelor",
    );
  });

  it("writes links without empty values and resets the page on demand", () => {
    const query = parseSearchQuery({ q: "право", city: "Казань", page: "4" });
    expect(searchHref(query)).toBe(
      `/programs?q=${encodeURIComponent("право")}&city=${encodeURIComponent("Казань")}&page=4`,
    );
    expect(searchHref(query, { page: 1, city: "" })).toBe(
      `/programs?q=${encodeURIComponent("право")}`,
    );
    expect(searchHref(parseSearchQuery({}))).toBe("/programs");
  });
});

describe("direction groups", () => {
  it("names a group by the first pair of a classifier code only", () => {
    expect(directionGroupOf("09.03.01")).toBe("09");
    expect(directionGroups["09"]).toBe("Информатика и вычислительная техника");
    expect(directionGroupOf("5.1.1")).toBeNull();
    expect(directionGroupOf("Код не указан")).toBeNull();
    expect(directionGroupOf("99.03.01")).toBeNull();
    expect(directionGroupOf(null)).toBeNull();
  });
});
