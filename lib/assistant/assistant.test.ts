import { afterEach, describe, expect, it, vi } from "vitest";
import type { IndexedRow } from "@/lib/catalog/search";
import type { Program } from "@/lib/data";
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

describe("Подбор с Максом", () => {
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
