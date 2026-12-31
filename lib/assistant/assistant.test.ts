import { afterEach, describe, expect, it, vi } from "vitest";
import type { IndexedRow } from "@/lib/catalog/search";
import type { Program } from "@/lib/data";
import type { DirectoryDetails } from "@/lib/directory/model";
import {
  collegeFilters,
  filteredCollegeAdmissions,
  getCollegeAdmissions,
} from "@/lib/colleges/admissions";
import { gpsPaidIntake } from "@/data-sources/universities/academy-gps/intake-2027";
import { questionSchema, answerSchema, historySchema } from "./contract";
import { parseIntent, type Index } from "./intent";
import { inferTopics, modelSettings } from "./model";
import { recommend } from "./recommend";

const sourceUrl = "https://example.edu/admissions";
const row: IndexedRow = {
  id: "p:code",
  universitySlug: "alpha",
  title: "Программная инженерия",
  code: "09.03.04",
  level: "bachelor",
  forms: ["full"],
  duration: null,
  profile: null,
  budget: { places: { value: 8, year: 2026 } },
  paid: null,
  kind: "program",
  sourceUrl,
  sourceYear: 2026,
  checkedAt: "2026-07-07",
  verified: true,
  href: "/programs/code",
  text: "программная инженерия",
  titleText: "программная инженерия",
  universityName: "АУ",
  city: "Москва",
  region: "г.Москва",
  group: "09",
};
const index: Index = {
  rows: [
    row,
    {
      ...row,
      universitySlug: "beta",
      city: "Санкт-Петербург",
      id: "l:test",
      href: "/universities/beta#programs",
      kind: "listing",
      verified: undefined,
    },
  ],
  cities: [
    ["Москва", 1],
    ["Санкт-Петербург", 1],
    ["Казань", 1],
    ["Нижний Новгород", 1],
    ["Великий Новгород", 1],
    ["Ростов-на-Дону", 1],
  ],
  regions: [["Московская область", 1]],
  universities: new Map([
    ["alpha", { name: "АУ", shortName: "АУ", city: "Москва" }],
  ]),
};
const fact = { year: 2026, value: 8, status: "verified", sourceUrl };
const program = {
  slug: "code",
  trust: { status: "verified", dataYear: 2026 },
  examRequirements: ["Математика", "Русский язык", "Информатика"].map(
    (subject) => ({
      required: true,
      subjects: [subject],
      minimum: { ...fact, value: 50 },
    }),
  ),
  dviValue: { ...fact, status: "not_applicable", value: null },
  passingScoreValue: {
    ...fact,
    value: 243,
    year: 2025,
    sourceUrl: "https://example.edu/score",
  },
  passingScoreExamScale: 300,
  budgetPlacesValue: fact,
} as Program;
const ask = (question: string, previous: string[] = []) =>
  questionSchema.parse({ question, previous });
const answer = (question: string, previous: string[] = []) =>
  answerSchema.parse(
    recommend(ask(question, previous), index, [program], false),
  );

describe("Подбор со Скаутом", () => {
  it("не смешивает заочную магистратуру ГПС с подбором по ЕГЭ", () => {
    const gps = {
      ...program,
      universitySlug: "academy-gps",
      nextIntake: gpsPaidIntake("40.05.03", "Очная"),
    };
    const check = (filter: string) =>
      answerSchema.parse(
        recommend(
          ask("Магистратура Академии ГПС в 2027 году " + filter),
          index,
          [gps],
          false,
        ),
      );
    const response = check("");
    expect(response.results).toHaveLength(2);
    expect(response.showMatch).toBe(false);
    expect(response.results[0].facts[0].label).toContain("10 сентября 2027");
    expect(check("20.04.01").results).toHaveLength(1);
    for (const filter of ["на бюджет", "очно", "с ЕГЭ", "в Санкт-Петербурге"]) {
      expect(check(filter).results, filter).toEqual([]);
    }
  });
  it("отделяет годовой тариф МФТИ от мест, другого года и семестра", () => {
    const rate = {
      universitySlug: "mipt",
      year: 2027,
      kind: "tuition",
      period: "year",
      funding: "paid",
      unit: "rub",
      code: "01.03.02",
      label: "На русском языке, кроме ФБВТ",
      stage: "Базовое высшее образование и бакалавриат",
      value: 1521000,
      source: { url: sourceUrl },
    };
    const profile = {
      universitySlug: "mipt",
      admissionFacts: [
        rate,
        {
          ...rate,
          code: null,
          label: "ФБВТ · все направления на русском языке",
          value: 2300000,
        },
        {
          ...rate,
          code: null,
          label: "БВО и бакалавриат · все направления на иностранных языках",
          value: 1624500,
        },
        {
          ...rate,
          code: null,
          stage: "Магистратура",
          label:
            "Магистратура · онлайн-программы центра «Пуск» на русском языке",
          value: 698000,
        },
        { ...rate, period: "semester" },
        { ...rate, year: 2026 },
      ],
    } as unknown as DirectoryDetails;
    const current = {
      ...index,
      universities: new Map([
        ["mipt", { shortName: "МФТИ", name: "МФТИ", city: "Долгопрудный" }],
      ]),
    };
    const cost = (q: string) =>
      answerSchema.parse(
        recommend(ask(q), current, [], false, undefined, [profile]),
      );
    const reply = cost("Сколько стоит 01.03.02 в МФТИ в 2027 году?");
    expect(reply.results).toHaveLength(1);
    expect(reply.results[0].facts[0].label.replace(/\s/g, "")).toContain(
      "1521000₽загод",
    );
    expect(reply.showMatch).toBe(false);
    for (const [q, value] of [
      ["ФБВТ 01.03.02", "2300000"],
      ["01.03.02 на английском", "1624500"],
      ["онлайн-магистратура Пуск", "698000"],
    ]) {
      const { results } = cost("Стоимость МФТИ 2027 " + q);
      expect(results).toHaveLength(1);
      expect(results[0].facts[0].label.replace(/\s/g, "")).toContain(
        value + "₽",
      );
    }
    for (const q of [
      "Стоимость МФТИ 2027 в магистратуре 01.03.02",
      "Стоимость МФТИ 2027 01.03.01",
      "Цена МФТИ 2027 заочно",
    ])
      expect(cost(q).results).toEqual([]);
  });
  it("выбирает базовое высшее образование отдельно от бакалавриата", () => {
    const basic = { ...row, level: "basic" as const };
    for (const question of ["БВО", "базовое высшее образование"]) {
      expect(parseIntent(ask(question), index).level).toBe("basic");
    }
    const filtered = { ...index, rows: [basic] };
    expect(
      recommend(ask("09.03.04 на БВО"), filtered, [program], false).results,
    ).toHaveLength(1);
    expect(
      recommend(ask("09.03.04 бакалавриат"), filtered, [program], false)
        .results,
    ).toHaveLength(0);
  });
  it("не переносит год и предмет из вопроса о расписании в новый поиск", () => {
    const previous = ["Когда ЕГЭ по физике в 2027 году?"];
    expect(answer("09.03.04 на бюджет", previous)).toEqual(
      answer("09.03.04 на бюджет"),
    );
    expect(answer("А минимумы по химии?", previous).campaign).toBe("minimums");
  });
  it("подбирает конкурс 2027 по баллам выбранной альтернативы", () => {
    const code = "40.05.03";
    const programs = [
      {
        ...program,
        code,
        form: "Очная" as const,
        title: "Судебная экспертиза",
        nextIntake: gpsPaidIntake(code, "Очная"),
      },
    ];
    const current = { ...index, rows: [{ ...row, code, group: "40" }] };
    const check = (request: string) =>
      answerSchema.parse(
        recommend(ask(code + " в 2027 " + request), current, programs, false),
      );
    const match = check(
      "на платное, сдаю русский 36, обществознание 42, историю 32",
    );
    expect(match.results[0].href).toBe("/programs/code#next-intake");
    expect(match.showMatch).toBe(true);
    expect(match.draft).toMatchObject({
      year: 2027,
      referenceFunding: "paid",
      exams: { "Русский язык": 36, История: 32 },
    });
    expect(match.results[0].facts[0].label).toContain("20 августа 2027");
    expect(
      check("на платное, сдаю русский 36, обществознание 42, историю 31")
        .results,
    ).toEqual([]);
    expect(check("на бюджет").results).toEqual([]);
    expect(answer("09.03.04 на бюджет 2028").results).toEqual([]);
  });
  it("показывает региональный бюджет без привязки к классу и городу", () => {
    const query = "СПО в Подмосковье 2027 на бюджет 18.02.14";
    const college = answer(query).results.find((r) =>
      r.href.includes("college-104958"),
    );
    expect(college?.city).toBe("Московская область");
    expect(college?.facts[0].label).toContain("25 · 2027");
    expect(answer("А после 9 класса?", [query]).results).toEqual([]);
    const sites = answer("СПО в Химках 2027 после 9 класса на бюджет");
    expect(sites.results[0].facts[0].label).toContain("325 · 2027");
    expect(decodeURIComponent(sites.results[0].href)).toContain("city=Химки");
    expect(
      answer("СПО в Солнечногорске 2027 после 9 класса на бюджет").results,
    ).toEqual([]);
    expect(answer("А в Воскресенске?", [query]).results).toEqual([]);
  });
  it("переносит в карточку филиала СПО город, год, форму и бюджет из вопроса", () => {
    const question = "СПО в Тонкине 2027 на бюджет заочно";
    const { results } = answer(question);
    expect(results).toHaveLength(1);
    const [result] = results;
    expect(result.city).toBe("пгт. Тонкино");
    expect(result.facts[0].label).toContain("25 · 2027");
    const url = new URL(result.href, "https://example.org");
    expect(url.pathname).toBe("/colleges/college-110470");
    expect(url.hash).toBe("#admissions");
    const params = Object.fromEntries(url.searchParams);
    const entry = getCollegeAdmissions("college-110470", Number(params.year))!;
    const filters = collegeFilters(params);
    expect(filters).toMatchObject({
      city: result.city,
      form: "distance",
      funding: "budget",
    });
    expect(
      filteredCollegeAdmissions(entry, filters)?.plan.groups,
    ).toMatchObject([
      { campus: "Тонкинский филиал", code: "08.02.14", budgetPlaces: 25 },
    ]);
    expect(answer("А после 9 класса?", [question]).results).toEqual([]);
    const baki = answer("СПО в Красных Баках 2027 на бюджет").results;
    expect(baki).toHaveLength(1);
    expect(baki[0].city).toBe("пгт. Красные Баки");
    expect(baki[0].facts[0].label).toContain("77 · 2027");
    expect(answer("СПО в Ваде 2027 на бюджет 08.02.08 заочно").results).toEqual(
      [],
    );
  });
  it("разделяет бюджет СПО 2027 по классам, городу и коду", () => {
    const first = "Колледжи 2027 в СПб после 9 класса";
    const unsafe = answer(first);
    for (const url of [
      "https://localhost/",
      "javascript:alert(1)",
      "https://test@university.example/",
    ]) {
      unsafe.results[0].facts[0].url = url;
      expect(answerSchema.safeParse(unsafe).success).toBe(false);
    }
    const places = answer(first).results.map((row) => row.facts[0].label);
    expect(places).toEqual(
      expect.arrayContaining([
        expect.stringContaining("275 · 2027"),
        expect.stringContaining("500 · 2027"),
      ]),
    );
    expect(answer("А 08.02.01?", [first]).results[0].facts[0].label).toContain(
      "150 · 2027",
    );
    const result = answer("СПО 2027 после 11 класса 07.02.01").results[0];
    expect(result.href).toBe(
      "/colleges/college-109725?year=2027&grade=11&code=07.02.01#admissions",
    );
    expect(result.facts[0].label).toContain("25 · 2027");
    expect(answer("Колледжи 2027 в Москве").results).toEqual([]);
    expect(answer("Колледжи 2027 платно в Петербурге").results).toEqual([]);
  });
  it("считает места СПО по площадке, исключая совместные группы с другим городом", () => {
    const count = (slug: string, q: string) =>
      answer(q).results.find((r) => r.href.includes(slug))?.facts[0].label;
    expect(
      count(
        "college-107125",
        "СПО в Твери 2026 после 9 класса 13.02.13 на бюджет",
      ),
    ).toBeUndefined();
    expect(
      count(
        "college-107125",
        "СПО в Селижарово 2026 после 9 класса 13.02.13 на бюджет",
      ),
    ).toContain("25 · 2026");
    expect(
      count("college-103410", "Владимир 2026 СПО 34.02.01 очно-заочно платно"),
    ).toContain("75 · 2026");
    expect(
      count("college-101402", "Колледжи 2026 Петрозаводск 15.02.17 на бюджет"),
    ).toBeUndefined();
  });
  it("переключает кампанию СПО и считает только указанную основу оплаты", () => {
    const query = "Колледжи 2026 после 9 класса 34.02.01 платно";
    const result = answer(query, ["Когда ЕГЭ по физике в 2027 году?"]);
    expect(result.campaign).toBe("colleges");
    expect(result.collegeYear).toBe(2026);
    const medical = result.results.find((r) =>
      r.href.includes("college-103410"),
    );
    expect(medical?.href).toBe(
      "/colleges/college-103410?year=2026&grade=9&code=34.02.01&funding=paid#admissions",
    );
    expect(medical?.facts[0].label).toBe(
      "Платных мест по проверенным группам · 50 · 2026",
    );
    expect(answer("А в 2027?", [query]).results).toEqual([]);
  });
  it("разделяет сроки РАНХиГС, условный допнабор и ограничения Москвы", () => {
    const base = "Когда подать документы в РАНХиГС 2027";
    const dates = answer(base + " на бюджет");
    expect(dates.results).toHaveLength(1);
    expect(dates.results[0].facts[0].label).toMatch(
      /10 июля.*25 июля.*17:00.*5 августа/,
    );
    expect(answer(base + " платно").results[0].facts[0].label).toMatch(
      /30 июля.*13 августа.*23 августа/,
    );
    expect(answer(base + " на допнабор").results[0].title).toContain(
      "при объявлении",
    );
    expect(answer(base + " в Москве заочно на бюджет").results).toEqual([]);
    expect(
      answer(base + " в Казани").results.some(
        (r) => r.href === "/universities/ranepa#admission-2027",
      ),
    ).toBe(false);
    expect(
      answer(base + " на магистратуру").results.some((r) =>
        r.href.includes("admission-2027"),
      ),
    ).toBe(false);
  });
  it.each([
    ["Нижнем Новгороде", "Нижний Новгород"],
    ["Великом Новгороде", "Великий Новгород"],
    ["Ростове-на-Дону", "Ростов-на-Дону"],
  ])("не применяет московское исключение в %s", (where, city) => {
    const query = "Сроки РАНХиГС 2027 в " + where + " заочно на бюджет";
    expect(answer(query).results.map((r) => r.city)).toEqual([city]);
  });
  it("сохраняет сроки РАНХиГС при уточнении филиала и финансирования", () => {
    const base = "Сроки РАНХиГС в Казани 2027 на бюджет";
    expect(
      answer("Сроки РАНХиГС в Казани 2027 на договор").results.map(
        (r) => r.title,
      ),
    ).toEqual(["Договор"]);
    expect(answer("А платно?", [base]).results.map((r) => r.title)).toEqual([
      "Договор",
    ]);
    expect(
      answer("А в Казани?", [
        "Сроки РАНХиГС 2027 в Москве на бюджет",
      ]).results.map((r) => r.city),
    ).toEqual(["Казань"]);
    expect(answer("Стоимость обучения?", [base]).results).toEqual([]);
    expect(
      answer("А в 2026?", [base]).results.some((r) =>
        r.href.includes("admission-2027"),
      ),
    ).toBe(false);
    expect(
      answer("Сроки дополнительного этапа зачисления на бюджет РАНХиГС 2027")
        .results[0].facts[0].label,
    ).toMatch(/9 августа.*11 августа/);
  });
  it("различает названия институтов управления и педагогических вузов", () => {
    expect(answer("Сроки БГПУ 2027").paragraphs[0]).toContain("Уточни город");
    const schools = new Map(index.universities);
    schools.set("russia-2082", {
      name: "Институт управления",
      shortName: "Институт управления",
      city: "Архангельск",
    });
    expect(
      parseIntent(ask("В Калининградский институт управления в 2027"), {
        ...index,
        universities: schools,
      }).university,
    ).toBe("russia-2064");
    expect(
      parseIntent(ask("Условия БГПУ в Благовещенске 2027"), index).university,
    ).toBe("russia-21");
    expect(parseIntent(ask("БГПУ в Уфе 2027"), index).university).not.toBe(
      "russia-21",
    );
  });
  it("различает сроки вступительных и периоды ЕГЭ", () => {
    expect(answer("Когда вступительные экзамены в МДАБ 2027?").campaign).toBe(
      "universities",
    );
    expect(answer("Когда подать документы по ЕГЭ 2027?").campaign).toBe(
      "universities",
    );
    const previous = answer(
      "Когда ЕГЭ по истории для выпускников прошлых лет 2027?",
    );
    expect(previous.calendarPeriod).toBe("reserve");
    expect(previous.paragraphs.join(" ")).toContain("23 июня или 26 июня");
    const autumn = answer("Когда ЕГЭ по русскому в сентябре 2027?");
    expect(autumn.calendarPeriod).toBe("autumn");
    expect(autumn.paragraphs.join(" ")).toContain("3 сентября");
    expect(
      answer("ЕГЭ математика профильная в сентябре 2027").paragraphs.join(" "),
    ).toContain("не назначен");
    expect(
      answer("Когда резервный ЕГЭ по химии в апреле?").paragraphs.join(" "),
    ).toContain("19 апреля");
  });
  it("называет дни ЕГЭ и ведомственные минимумы 2027 отдельно от проходных", () => {
    const calendar = answer("Когда ЕГЭ 2027 по информатике?");
    expect(calendar.paragraphs.join(" ")).toContain("18 июня или 19 июня");
    expect(calendar.references?.[0].url).toContain("0001202612170019");
    const minimums = answer("А минимумы по физике?", ["ЕГЭ 2027"]);
    expect(minimums.paragraphs.join(" ")).toContain(
      "41 для вузов Минобрнауки, 40 для вузов Минпросвещения",
    );
    expect(minimums.references).toHaveLength(2);
    expect(minimums.showMatch).toBe(false);
  });
  it("берёт первый год учебного года и не выдаёт старую карточку за новый набор", () => {
    expect(parseIntent(ask("приём 2026/2027"), index).year).toBe(2026);
    for (const year of ["2027", "2027/28", "2027/2028"]) {
      const query = answer("09.03.04 на бюджет " + year);
      expect(query.campaign).toBe("universities");
      expect(query.results).toHaveLength(0);
      expect(query.draft).toBeUndefined();
    }
  });
  it("сохраняет платную программу при расширении поиска и передаёт верную основу", () => {
    const paidIndex: Index = {
      ...index,
      rows: [
        {
          ...row,
          code: "43.03.03",
          budget: null,
          paid: { places: { value: 60, year: 2026 } },
        },
      ],
    };
    const paidProgram: Program = {
      ...program,
      passingScoreValue: { ...program.passingScoreValue, value: null },
      paidPassingHistory: [
        { ...program.passingScoreValue, value: 221, examScale: 300 },
      ],
      paidPlacesValue: { ...program.budgetPlacesValue, value: 60 },
    };
    const first = "43.03.03 Москва на платное, 221 балл";
    const paid = recommend(ask(first), paidIndex, [paidProgram], false);
    expect(paid.results).toHaveLength(1);
    expect(paid.refinements).not.toContain("Бюджет и платное");
    const expanded = recommend(
      ask("Бюджет и платное", [first]),
      paidIndex,
      [paidProgram],
      false,
    );
    expect(expanded.results).toEqual(paid.results);
    expect(expanded.draft?.referenceFunding).toBe("paid");
    expect(expanded.paragraphs[0]).toContain("Платное");
    const subjects = recommend(
      ask("Сдаю русский, математику и информатику"),
      paidIndex,
      [paidProgram],
      false,
    );
    expect(subjects.draft?.referenceFunding).toBe("paid");
    expect(subjects.results).toEqual(paid.results);
    expect(
      recommend(ask("Только бюджет", [first]), paidIndex, [paidProgram], false)
        .results,
    ).toEqual([]);
  });
  it("отличает количество мест от суммы ЕГЭ и склоняет слово «балл»", () => {
    for (const question of [
      "120 мест в Москве",
      "230 тысяч в год",
      "2027 год",
    ]) {
      expect(answer(question).showMatch).toBe(false);
    }
    for (const phrase of [
      "221 балл",
      "222 балла",
      "211 баллов",
      "215 баллов",
    ]) {
      expect(answer("Москва " + phrase).paragraphs[0]).toContain(phrase);
    }
  });
  it("приоритет у баллов по предметам, даже когда сумма написана в том же сообщении", () => {
    const reply = answer("ЕГЭ 250. Русский 78, математика 90, информатика 85");
    expect(reply.paragraphs.join(" ")).not.toMatch(/250|напиши баллы/);
    expect(reply.results[0].facts.at(-1)?.label).toContain("у тебя 253");
  });
  it("учитывает платные ДВИ СПбГУ и не сравнивает сумму ЕГЭ с двумя ЕГЭ и ДВИ", async () => {
    const { programs } = await import("@/lib/data");
    const find = (slug: string, question: string) => {
      const card = programs.find((p) => p.slug === slug)!;
      const candidate: IndexedRow = {
        ...row,
        id: "p:" + slug,
        code: card.code,
        group: card.code.slice(0, 2),
        universitySlug: card.universitySlug,
        paid: { places: { value: card.paidPlaces!, year: 2026 } },
        href: "/programs/" + slug,
        budget: null,
      };
      return recommend(
        ask(question),
        { ...index, rows: [candidate] },
        [card],
        false,
      );
    };
    const theatre = find(
      "spbu-52-05-01-5280",
      "52.05.01 на платное, русский 65, литература 62, обществознание 75",
    );
    expect(theatre.results).toHaveLength(1);
    expect(theatre.paragraphs.join(" ")).toContain("ДВИ");
    expect(
      find("spbu-49-03-02-5354", "49.03.02 на платное, ЕГЭ 166").results,
    ).toEqual([]);
  });
  it("дополнительный ЕГЭ оставляет программы с ДВИ без сравнения, если выполнены минимумы", () => {
    const art: Program = {
      ...program,
      examRequirements: ["Русский язык", "Литература"].map((subject) => ({
        ...program.examRequirements[0],
        subjects: [subject],
      })),
      dviValue: { ...program.budgetPlacesValue, value: "Рисунок" },
      dviMinimum: { ...program.budgetPlacesValue, value: 40 },
      dviMax: { ...program.budgetPlacesValue, value: 100 },
    };
    const followup = ask("Ещё обществознание 75", [
      "Русский 65, литература 62",
    ]);
    const reply = recommend(followup, index, [art], false);
    expect(reply.results).toHaveLength(1);
    expect(reply.results[0].facts.at(-1)?.label).not.toContain("у тебя");
    expect(reply.paragraphs.join(" ")).toContain("ДВИ");
    expect(
      recommend(
        ask("Русский 15, литература 62, обществознание 75"),
        index,
        [art],
        false,
      ).results,
    ).toEqual([]);
    expect(
      recommend(followup, index, [{ ...art, dviMinimum: undefined }], false)
        .results,
    ).toEqual([]);
  });
  it("предлагает расширить пустой поиск, сохраняя остальные условия", () => {
    const first = "Программирование на платном в Казани";
    const reply = answer(first);
    expect(reply.results).toEqual([]);
    expect(reply.refinements).toEqual(["По всей России", "Бюджет и платное"]);
    const next = answer("По всей России", [first]);
    expect(next.results).toEqual([]);
    expect(next.refinements).toEqual(["Бюджет и платное"]);
    const expanded = answer("Бюджет и платное", [first, "По всей России"]);
    expect(expanded.results[0].href).toBe("/programs/code");
    expect(expanded.refinements).toEqual(["Только бюджет"]);
    expect(expanded.paragraphs[0]).toBe("Программирование");
  });
  it("понимает краткую запись суммы ЕГЭ и уточнение без слова «баллов»", () => {
    expect(answer("Хочу в IT, ЕГЭ 230").paragraphs[0]).toContain("230 баллов");
    expect(answer("245", ["У меня 230 баллов"]).paragraphs[0]).toContain(
      "245 баллов",
    );
    expect(answer("Ищу программирование в Москве в 2027").showMatch).toBe(
      false,
    );
  });
  it("передаёт в расчёт только названные предметы и баллы после исправлений", () => {
    const reply = answer("Математика 78", [
      "На платное. Сдаю русский 0, математику 45 и информатику",
    ]);
    expect(reply.draft).toEqual({
      referenceFunding: "paid",
      exams: { "Русский язык": 0, Математика: 78, Информатика: null },
    });
    expect(answer("Хочу в IT, 230 баллов").draft?.exams).toEqual({});
    expect(answer("Программирование").draft).toBeUndefined();
  });
  it("учитывает подходящий набор из четырёх ЕГЭ и сравнивает только проверенные баллы", () => {
    const reply = answer(
      "Русский 78, математика 90, информатика 85, физика 87",
    );
    expect(reply.results[0]?.href).toBe("/programs/code");
    expect(reply.results[0]?.facts.at(-1)?.label).toContain("у тебя 253");
    expect(answer("Русский, математика, физика").results).toEqual([]);
    expect(
      answer("Русский, математика, информатика").results[0].facts.at(-1)?.label,
    ).not.toContain("у тебя");
  });
  it("подбирает проверенные программы и использует конкретный источник каждого числа", () => {
    const result = answer(
      "Хочу стать программистом в Москве. Сдаю информатику, математику и русский. У меня примерно 230 баллов.",
    );
    expect(result.results).toHaveLength(1);
    expect(result.results[0].facts).toEqual([
      { label: "Бюджетных мест 8 · 2026", url: sourceUrl },
      {
        label: "Проходной на бюджет 243 · 2025",
        url: "https://example.edu/score",
      },
    ]);
    const absent = {
      ...program,
      passingScoreValue: { ...program.passingScoreValue, value: null },
    };
    expect(
      recommend(ask("Программирование в Москве"), index, [absent], false)
        .results[0].facts,
    ).toHaveLength(1);
    expect(
      recommend(
        ask("Программист в Москве с 230 баллами"),
        index,
        [absent],
        false,
      ).results,
    ).toEqual([]);
  });
  it("не сравнивает несопоставимые шкалы или баллы ниже минимума", () => {
    expect(
      recommend(
        ask("Программист в Москве с 230 баллами"),
        index,
        [{ ...program, passingScoreExamScale: 400 }],
        false,
      ).results,
    ).toEqual([]);
    expect(
      answer("Сдаю математику 45, русский 98, информатику 100").results,
    ).toEqual([]);
    expect(
      answer("Сдаю математику 95, русский 98, информатику 100").results,
    ).toHaveLength(1);
  });
  it("при уточнении меняет город и сохраняет направление и форму оплаты", () => {
    expect(
      answer("А в Питере?", [
        "Покажи 09.03.04 на бюджете в Москве",
      ]).results.map((r) => r.href),
    ).toEqual(["/universities/beta#programs"]);
    expect(answer("Найди программную инженерию в Казани").results).toEqual([]);
    expect(parseIntent(ask("Есть в Московской области?"), index).region).toBe(
      "Московская область",
    );
  });
  it("использует новые баллы по предметам после общей суммы", () => {
    const details = "Русский 78, математика 90, информатика 85";
    for (const previous of ["У меня 310 баллов", "У меня 240 баллов"]) {
      expect(
        parseIntent(ask(details, [previous]), index).total,
      ).toBeUndefined();
      expect(answer(details, [previous]).results).toHaveLength(1);
    }
    const corrected = parseIntent(ask("Теперь 245 баллов", [details]), index);
    expect(corrected.total).toBe(245);
    expect(corrected.scores).toEqual({});
  });
  it("заменяет исправленный перечень экзаменов, сохраняя остальные фильтры", () => {
    const previous = [
      "На бюджете в Москве. Сдаю русский 75, физику 88 и информатику 92",
    ];
    const correction = "Нет, сдаю русский, математику и информатику";
    const intent = parseIntent(ask(correction, previous), index);
    expect(intent.subjects).toEqual([
      "Русский язык",
      "Математика",
      "Информатика",
    ]);
    expect(intent.scores).toEqual({});
    expect(intent.city).toBe("Москва");
    expect(intent.funding).toBe("budget");
    expect(answer(correction, previous).results).toHaveLength(1);
  });
  it("при уточнении одного балла сохраняет остальные", () => {
    const previous = ["Сдаю русский 70, математику 45 и информатику 80"];
    const correction = "Математика 78";
    expect(parseIntent(ask(correction, previous), index).scores).toEqual({
      "Русский язык": 70,
      Математика: 78,
      Информатика: 80,
    });
    expect(answer(correction, previous).results).toHaveLength(1);
  });
  it("различает увлечения и экзамены и сохраняет профиль при уточнении", () => {
    expect(
      parseIntent(
        ask("Люблю биологию и химию. Какие есть направления?"),
        index,
      ).topics.map((t) => t.title),
    ).toEqual(expect.arrayContaining(["Биология", "Химия"]));
    expect(
      parseIntent(
        ask("Люблю рисовать, но математика даётся сложно"),
        index,
      ).topics.map((t) => t.title),
    ).toEqual(["Дизайн"]);
    expect(parseIntent(ask("Сдаю химию и биологию"), index).topics).toEqual([]);
    expect(
      parseIntent(ask("Найти медицинские вузы"), index).topics.map(
        (t) => t.title,
      ),
    ).toEqual(["Медицина"]);
  });
  it("оставляет поиск бесплатным и включает разбор только по праву Плюс", () => {
    const input = ask("Кем мне стать? Люблю программировать");
    const free = recommend(input, index, [program], false);
    expect(free.offerPlus).toBe(true);
    expect(free.results.length).toBeGreaterThan(0);
    expect(free.paragraphs.join(" ")).not.toContain("игру");
    const plus = recommend(input, index, [program], true);
    expect(plus.offerPlus).toBe(false);
    expect(plus.paragraphs.join(" ")).toContain("игру");
    const followup = recommend(
      ask("Кем мне стать?", ["Программирование в Москве"]),
      index,
      [program],
      true,
    );
    expect(followup.paragraphs.join(" ")).toContain("игру");
    const mixed = recommend(
      ask("Люблю рисовать и программировать"),
      index,
      [program],
      true,
    );
    expect(mixed.paragraphs.join(" ")).toContain("разработку интерфейсов");
  });
  it("не восстанавливает недопустимые ссылки и не принимает права от клиента", () => {
    expect(
      questionSchema.safeParse({ question: "Выбор", plus: true }).success,
    ).toBe(false);
    expect(
      questionSchema.safeParse({ question: "1".repeat(501) }).success,
    ).toBe(false);
    const result = answer("Ищу программирование в Москве");
    result.results[0].href = "javascript:0";
    expect(
      historySchema.safeParse([{ question: "Москва", answer: result }]).success,
    ).toBe(false);
  });
});

describe("Адаптер модели", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });
  it("отключает незащищённые адреса", () => {
    vi.stubEnv("ASSISTANT_URL", "http://example.test/ai");
    vi.stubEnv("ASSISTANT_MODEL", "demo");
    vi.stubEnv("ASSISTANT_API_KEY", "test");
    expect(modelSettings()).toBeNull();
    vi.stubEnv("ASSISTANT_URL", "invalid");
    expect(modelSettings()).toBeNull();
    vi.stubEnv("ASSISTANT_URL", "https://example.test/ai");
    expect(modelSettings()).toBeTruthy();
  });
  it("отправляет только очищенный вопрос и принимает только допустимые направления", async () => {
    const mock = vi
      .fn()
      .mockImplementationOnce(() =>
        Response.json({
          choices: [
            { message: { content: JSON.stringify({ interests: ["Дизайн"] }) } },
          ],
        }),
      )
      .mockImplementationOnce(() =>
        Response.json({
          choices: [
            {
              message: {
                content: JSON.stringify({ interests: ["Дизайн"], score: 100 }),
              },
            },
          ],
        }),
      );
    vi.stubGlobal("fetch", mock);
    const settings = {
      endpoint: "https://example.test/api",
      key: "test",
      model: "demo",
    };
    const topics = await inferTopics(
      "Обожаю иллюстрации! test@example.test +7 900 000 00 00",
      settings,
    );
    expect(topics?.map((t) => t.title)).toEqual(["Дизайн"]);
    expect(mock.mock.calls[0][1].body).not.toMatch(/test@example|900/);
    expect(await inferTopics("Дизайн", settings)).toBeNull();
  });
});
