import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  branchesByHead,
  collegeDirectoryEntries,
  collegeEntries,
  getCollege,
  isOfficialCollegeSource,
  outsideCatalog,
  safeWebsite,
  searchColleges,
  unresolved,
} from "./directory";
import { collegeProfiles, getCollegeProfile } from "./profiles";
import { collegeResetYear, collegeSuggestionHref } from "./navigation";
import { officialWebsite } from "@/lib/website-health";

describe("college directory", () => {
  it("проверяет подсказку по действующим фильтрам и не меняет год при сбросе", () => {
    const slug = "college-110470";
    const item = { slug, label: getCollege(slug)!.name };
    const form = new FormData();
    expect(collegeSuggestionHref(item, form)).toBe("/colleges/" + slug);
    form.set("city", "пгт. Тонкино");
    form.set("year", "2026");
    form.set("form", "distance");
    form.set("funding", "budget");
    form.set("page", "3");
    form.set("scores", "100");
    const result = () => {
      const url = new URL(
        collegeSuggestionHref(item, form),
        "https://example.org",
      );
      expect(url.pathname).toBe("/colleges");
      expect([...url.searchParams.keys()].sort()).toEqual([
        "city",
        "form",
        "funding",
        "q",
        ...(form.has("region") ? ["region"] : []),
        "year",
      ]);
      return searchColleges(Object.fromEntries(url.searchParams));
    };
    expect(result().total).toBe(0);
    form.set("year", "2027");
    expect(result().entries.map((row) => row.slug)).toEqual([slug]);
    form.set("region", "Московская область");
    expect(result().total).toBe(0);
    expect(collegeResetYear("2026", undefined, [2027])).toBeUndefined();
    expect(
      collegeResetYear(["2026", "2027"], undefined, [2027]),
    ).toBeUndefined();
    expect(collegeResetYear("2026", undefined, [2027, 2026])).toBe(2026);
    expect(collegeResetYear(undefined, 2026, [2027, 2026])).toBe(2026);
  });
  it("accounts for every historical entry and keeps branches off independent routes", () => {
    expect(collegeEntries).toHaveLength(3097);
    expect(collegeDirectoryEntries).toHaveLength(4155);
    const branches = [...branchesByHead.values()].flat();
    expect(branches.length + outsideCatalog.length + unresolved.length).toBe(
      1058,
    );
    expect(new Set(branches.map(({ slug }) => slug)).size).toBe(
      branches.length,
    );
    expect(
      branchesByHead
        .get("college-111170")
        ?.some(({ slug }) => slug === "college-14014352"),
    ).toBe(true);
    expect(getCollege("college-14014352")).toBeUndefined();
  });

  it("combines name, region, city and ownership in a shareable result", () => {
    const result = searchColleges({
      q: "СОВРЕМЕННОГО управления",
      region: "г.Москва",
      city: "Москва",
      ownership: "private",
    });
    expect(result.entries.map(({ slug }) => slug)).toContain("college-108819");
    expect(
      result.entries.every(
        ({ region, city, ownership }) =>
          region === "г.Москва" && city === "Москва" && ownership === "private",
      ),
    ).toBe(true);
    expect(searchColleges({ q: "неттакогоколледжа" }).total).toBe(0);
  });

  it("normalizes invalid parameters and bounds pagination", () => {
    const result = searchColleges({
      region: ["г.Москва"],
      city: "неизвестно",
      page: "7777",
      year: ["2027", "2026"],
      grade: "09",
    });
    expect(result.region).toBe("");
    expect(result.city).toBe("");
    expect(result.year).toBe("");
    expect(result.grade).toBe("");
    expect(result.page).toBe(result.pages);
    expect(result.entries).not.toEqual(searchColleges({ page: "1" }).entries);
  });

  it("filters by year and entry grade without assuming a route for unknown grades", () => {
    const east = { q: "Уссурийский агропромышленный", grade: "9" };
    const found = searchColleges({ ...east, year: "2026" });
    expect(found.years).toEqual(expect.arrayContaining([2027, 2026]));
    expect(found.entries.map((entry) => entry.slug)).toEqual([
      "college-102802",
    ]);
    expect(searchColleges({ ...east, grade: "11" }).total).toBe(0);
    expect(searchColleges({ ...east, year: "2027" }).total).toBe(0);
    expect(searchColleges({ year: "2099" }).total).toBe(0);
    const unknown = { q: "Красноярский медицинский техникум", year: "2026" };
    expect(searchColleges(unknown).total).toBe(1);
    expect(searchColleges({ ...unknown, grade: "9" }).total).toBe(0);
    expect(searchColleges({ ...unknown, grade: "11" }).total).toBe(0);
  });

  it("matches the code, grade, funding and form within one group in the selected year", () => {
    const query = {
      q: "Петербургский архитектурно 07.02.01",
      year: "2027",
      grade: "11",
      form: "full",
      funding: "budget",
    };
    expect(searchColleges(query).entries.map(({ slug }) => slug)).toEqual([
      "college-109725",
    ]);
    for (const change of [
      { grade: "9" },
      { funding: "paid" },
      { form: "distance" },
      { q: "Петербургский архитектурно 07.02.01 08.02.01" },
    ]) {
      expect(searchColleges({ ...query, ...change }).total).toBe(0);
    }
    const older = { ...query, year: "2026", grade: "9" };
    expect(searchColleges(older).total).toBe(0);
    expect(searchColleges({ ...older, funding: "paid" }).total).toBe(1);
    const evening = {
      ...query,
      year: "2026",
      q: "Петербургский архитектурно 08.02.01",
      form: "distance",
    };
    expect(searchColleges(evening).total).toBe(0);
    expect(searchColleges({ ...evening, funding: "paid" }).total).toBe(1);
  });

  it("учитывает варианты названия города и не сбрасывает город из другого региона", () => {
    const query = { region: "Московская область", year: "2026" };
    for (const [city, slug] of [
      ["Королёв", "college-104887"],
      ["Королев", "college-104887"],
      ["Щелково", "college-111121"],
      ["Щёлково", "college-111121"],
      ["д. Долгое Ледово", "college-111121"],
      ["Долгое Ледово", "college-111121"],
    ]) {
      expect(
        searchColleges({ ...query, city }).entries.map((c) => c.slug),
      ).toEqual([slug]);
    }
    expect(
      searchColleges({ region: "г.Москва", city: "Химки", year: "2027" }),
    ).toMatchObject({ city: "Химки", total: 0 });
  });

  it("находит площадку в Козино без указания года", () => {
    const result = searchColleges({
      city: "Козино",
      region: "Московская область",
      q: "Подмосковье",
    });
    expect(result.entries.map((c) => c.slug)).toEqual(["college-111197"]);
    expect(result.city).toBe("Козино");
  });

  it("находит пять филиалов Нижегородской области с местами по приказу 2027 года", () => {
    const query = {
      region: "Нижегородская область",
      year: "2027",
      funding: "budget",
    };
    for (const [site, slug] of [
      ["пгт. Красные Баки", "college-105221"],
      ["с. Гагино", "college-105237"],
      ["с. Вад", "college-105265"],
      ["пгт. Тонкино", "college-110470"],
      ["пгт. Шаранга", "college-110470"],
    ]) {
      for (const city of [site, site.split(". ")[1]]) {
        const found = searchColleges({ ...query, city });
        expect(found.cities).toContain(site);
        expect(found.city).toBe(site);
        expect(found.entries.map((c) => c.slug)).toEqual([slug]);
      }
    }
    // В филиале есть только очные места. У заочной строки нет площадки.
    const vad = { ...query, city: "Вад", q: "08.02.08", form: "full" };
    expect(searchColleges(vad).total).toBe(1);
    for (const change of [
      { form: "distance" },
      { funding: "paid" },
      { grade: "9" },
      { grade: "11" },
      { year: "2026" },
      { city: "Перевоз" },
    ]) {
      expect(searchColleges({ ...vad, ...change }).total).toBe(0);
    }
  });

  it("searches the teaching site instead of assigning the whole order to the legal address", () => {
    const query = {
      region: "Московская область",
      year: "2027",
      city: "Химки",
      grade: "9",
      q: "34.02.01",
      funding: "budget",
    };
    expect(searchColleges(query).entries.map((c) => c.slug)).toEqual([
      "college-111197",
    ]);
    expect(searchColleges({ ...query, city: "Солнечногорск" }).total).toBe(0);
    expect(
      searchColleges({
        region: query.region,
        year: "2027",
        city: "Воскресенск",
      }).total,
    ).toBe(0);
  });

  it("lists a college with two matching plans only once", () => {
    const params = {
      grade: "11",
      q: "Петербургский архитектурно строительный",
    };
    for (const year of ["", "2026", "2027"]) {
      expect(
        searchColleges({ ...params, year }).entries.map((entry) => entry.slug),
      ).toEqual(["college-109725"]);
    }
  });

  it("keeps historical records and sourced college facts distinct", () => {
    const college = getCollege("college-109606");
    const profile = getCollegeProfile("college-109606");
    expect(college?.directory.sourceYear).toBe(2025);
    expect(profile?.contacts.email?.sourceUrl).toContain("/sveden/common");
    expect(
      profile?.programs.every(
        ({ code, forms, sourceYear }) =>
          /^\d{2}\.0[12]\.\d{2}$/.test(code) && forms && sourceYear === null,
      ),
    ).toBe(true);
    expect(profile?.programs.length).toBeGreaterThan(0);
    expect(safeWebsite("javascript:alert(1)")).toBeNull();
    expect(safeWebsite("https://name:password@college.ru")).toBeNull();
  });

  it("restricts evidence to the college's published folder and current host", () => {
    const slug = "college-110689";
    const site = "https://edu.tatar.ru/r_sloboda/org6224/main-news";
    expect(isOfficialCollegeSource(slug, site + "/sveden/common/")).toBe(true);
    for (const url of [
      site.replace(/^https/, "http"),
      site + "-other/sveden/common/",
      site + "/%252e%252e/other",
      site + "/../other",
      "https://edu.tatar.ru/other",
      "https://tatar.ru/r_sloboda/org6224/main-news",
      "https://edu.tatar.ru:8001/r_sloboda/org6224/main-news",
      "https://user@edu.tatar.ru/r_sloboda/org6224/main-news",
    ]) {
      expect(isOfficialCollegeSource(slug, url), url).toBe(false);
    }
    expect(isOfficialCollegeSource("college-110820", "https://momk.ru/")).toBe(
      false,
    );
    expect(
      isOfficialCollegeSource(
        "college-110820",
        "https://mocomk.ru/sveden/common/",
      ),
    ).toBe(true);
  });
});

describe("college profiles from official sites", () => {
  it("keeps the Kamyshlov 2027 announcement independent of the 2026 plan", () => {
    const profile = getCollegeProfile("college-106769")!;
    expect(profile.programs).toHaveLength(5);
    expect(
      profile.programs.every((p) => p.forms === null && p.sourceYear === 2027),
    ).toBe(true);
    const query = { q: "Камышловский педагогический колледж" };
    expect(searchColleges({ ...query, year: "2026", grade: "11" }).total).toBe(
      1,
    );
    expect(searchColleges({ ...query, year: "2027" }).total).toBe(0);
  });

  it("keeps the Parus announcement separate from confirmed admission plans", () => {
    const profile = getCollegeProfile("college-105020")!;
    expect(profile.programs.map(({ code }) => code)).toEqual([
      "54.02.01",
      "38.02.01",
      "09.02.11",
      "38.02.08",
      "40.02.04",
    ]);
    expect(
      profile.programs.every(
        ({ sourceYear, forms }) => sourceYear === 2027 && forms === null,
      ),
    ).toBe(true);
    expect(
      searchColleges({ q: "Подольский колледж Парус", year: "2027" }).total,
    ).toBe(0);
  });

  it("keeps the first Altai college's actual link and skips a conflicting medical code", () => {
    expect(
      getCollegeProfile("college-102284")?.contacts.telephone?.sourceUrl,
    ).toBe("https://altask.ru/index.php/sveden-common");
    const medical = getCollegeProfile("college-103317")!.programs;
    expect(medical.some((row) => row.title === "Сестринское дело")).toBe(false);
    expect(medical.some((row) => row.title === "Лечебное дело")).toBe(true);
  });

  it("keeps the regional and Moscow queue in sync with published profiles", () => {
    const queue = readFileSync("docs/catalog-fill/COLLEGES-QUEUE.md", "utf8");
    const labels = new Map(
      Array.from(
        queue.matchAll(/^- `(college-\d+)` .* · (.+)$/gm),
        ([, id, label]) => [id, label],
      ),
    );
    for (const { slug, contacts, programs } of collegeProfiles) {
      const expected = [
        Object.keys(contacts).length && "контакты",
        programs.length && "перечень",
      ].filter(Boolean);
      expect(labels.get(slug), slug).toBe(expected.join(" и "));
    }
  });

  it("excludes the Agryz branch and regional ministry contacts", () => {
    const head = getCollegeProfile("college-100421")!;
    expect(head.programs.some(({ code }) => code === "23.01.09")).toBe(false);
    expect(head.programs.some(({ code }) => code === "23.02.07")).toBe(true);
    expect(head.contacts.telephone).toBeUndefined();
    const polytechnic = getCollegeProfile("college-100645")!;
    expect(polytechnic.contacts.email?.value).toBe("tum_tpc@63edu.ru");
    expect(polytechnic.contacts.telephone?.value).toBe("(8482) 29-00-96");
  });

  it("uses the reviewed Krasnoyarsk address and hides the unrelated Lipetsk site", () => {
    const entry = getCollege("college-102716")!;
    expect(entry.website).toBe("http://www.pedcolledge.ru");
    expect(officialWebsite(entry)).toBe("https://www.pedcollege.ru/");
    expect(getCollegeProfile(entry.slug)?.programs).toHaveLength(6);
    expect(officialWebsite(getCollege("college-104703")!)).toBeNull();
  });

  it("uses the specialty name instead of a qualification or a link to another document", () => {
    const technical = getCollegeProfile("college-103512")!;
    const byCode = (code: string) =>
      technical.programs.find((p) => p.code === code);
    expect(byCode("09.02.11")?.title).toBe(
      "Разработка и управление программным обеспечением",
    );
    expect(byCode("15.02.17")?.title).toContain("промышленного оборудования");
    const teaching = getCollegeProfile("college-103167")!;
    expect(teaching.programs.find((p) => p.code === "44.02.01")?.title).toBe(
      "Дошкольное образование",
    );
    for (const program of teaching.programs) {
      expect(program.title).not.toMatch(
        /аккредитовано|рабочие программы воспитания/i,
      );
    }
  });

  it("preserves separate study forms and distinguishes an undated program list", () => {
    const medical = getCollegeProfile("college-103410")!;
    const medicine = medical.programs.filter(({ code }) => code === "31.02.01");
    expect(medicine.map(({ forms }) => forms).sort()).toEqual(
      ["очная", "очно-заочная"].sort(),
    );
    for (const program of medicine) {
      expect(program).toMatchObject({
        title: "Лечебное дело",
        sourceYear: 2026,
        sourceUrl: "https://vbmk33.ru/index/obrazovanie/0-85",
      });
    }
    const agricultural = getCollegeProfile("college-103109")!;
    expect(agricultural.programs).toContainEqual(
      expect.objectContaining({ code: "36.02.01", sourceYear: null }),
    );
  });

  const hostOf = (url: string) =>
    new URL(url).hostname.replace(/^www\./, "").toLowerCase();

  it("belong to a head college once and cite that college's own site", () => {
    const seen = new Set<string>();
    for (const profile of collegeProfiles) {
      expect(seen.has(profile.slug), profile.slug).toBe(false);
      seen.add(profile.slug);
      const college = getCollege(profile.slug);
      expect(college, profile.slug).toBeDefined();
      const site = hostOf(officialWebsite(college!)!);
      const facts = [...Object.values(profile.contacts), ...profile.programs];
      expect(facts.length, profile.slug).toBeGreaterThan(0);
      for (const fact of facts) {
        const host = hostOf(fact!.sourceUrl);
        expect(
          host === site ||
            host.endsWith(`.${site}`) ||
            site.endsWith(`.${host}`),
          `${profile.slug}: ${fact!.sourceUrl}`,
        ).toBe(true);
        expect(fact!.sourceSha256, profile.slug).toMatch(/^[a-f0-9]{64}$/);
        expect(Number.isNaN(Date.parse(fact!.checkedAt)), profile.slug).toBe(
          false,
        );
      }
    }
  });
});
