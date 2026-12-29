import { afterEach, describe, expect, it, vi } from "vitest";
import { historySchema, type History } from "./contract";
import { matchDraft, matchHref, saveHistory, storedHistory } from "./history";

const turn: History[number] = {
  id: crypto.randomUUID(),
  question: "Сдаю русский, математику 78 и информатику 0",
  answer: {
    showMatch: true,
    offerPlus: false,
    paragraphs: [],
    results: [
      {
        href: "/programs/code",
        title: "Тест",
        university: "АУ",
        city: "Москва",
        facts: [],
      },
    ],
    draft: {
      referenceFunding: "paid",
      exams: { "Русский язык": null, Математика: 78, Информатика: 0 },
    },
  },
};

describe("Переход из ответа Скаута к расчёту", () => {
  it("сохраняет год проверки, якорь карточки не мешает отбору программы", () => {
    const item = structuredClone(turn);
    item.answer.draft!.year = 2027;
    item.answer.results[0].href += "#next-intake";
    saveHistory("guest", [item]);
    const url = new URL(matchHref(item), "https://example.test");
    expect(JSON.parse(url.searchParams.get("filters")!)).toEqual({
      year: 2027,
      referenceFunding: "paid",
    });
    expect(matchDraft("guest", item.id)?.programs).toEqual(
      new Set(["/programs/code"]),
    );
  });
  afterEach(() => {
    saveHistory("guest", []);
    vi.unstubAllGlobals();
  });
  it("оставляет в адресе только идентификатор и основу для проверки", () => {
    const url = new URL(matchHref(turn), "https://example.test");
    expect(url.pathname).toBe("/match");
    expect(Object.fromEntries(url.searchParams)).toEqual({
      fromScout: turn.id,
      filters: JSON.stringify({ referenceFunding: "paid" }),
    });
  });
  it("читает прежний диалог до первого сохранения и очищает оба ключа", () => {
    const entries = new Map([["postupai:max:legacy", JSON.stringify([turn])]]);
    vi.stubGlobal("sessionStorage", {
      getItem: entries.get.bind(entries),
      setItem: entries.set.bind(entries),
      removeItem: entries.delete.bind(entries),
    });
    expect(storedHistory("legacy")).toEqual([turn]);
    expect(storedHistory("other")).toEqual([]);
    saveHistory("legacy", [turn]);
    expect([...entries.keys()]).toEqual(["postupai:assistant:legacy"]);
    entries.set("postupai:max:legacy", JSON.stringify([turn]));
    saveHistory("legacy", []);
    expect(entries.size).toBe(0);
    expect(storedHistory("legacy")).toEqual([]);
  });
  it.each([true, false])(
    "использует выбранный ответ своей вкладки и аккаунта, хранилище доступно — %s",
    (available) => {
      const entries = new Map<string, string>();
      vi.stubGlobal(
        "sessionStorage",
        available
          ? {
              setItem: entries.set.bind(entries),
              getItem: entries.get.bind(entries),
              removeItem: entries.delete.bind(entries),
            }
          : undefined,
      );
      const next = {
        ...turn,
        id: crypto.randomUUID(),
        answer: { ...turn.answer, draft: undefined },
      };
      saveHistory("guest", [turn, next]);
      expect(matchDraft("guest", turn.id)).toEqual({
        scores: { Математика: 78, Информатика: 0 },
        subjects: ["Русский язык", "Математика", "Информатика"],
        programs: new Set(["/programs/code"]),
      });
      expect(matchDraft("guest", next.id)).toBeUndefined();
      expect(matchDraft("other", turn.id)).toBeUndefined();
      expect(matchDraft("guest")).toBeUndefined();
      saveHistory("guest", []);
      expect(matchDraft("guest", turn.id)).toBeUndefined();
    },
  );
  it("отбрасывает неизвестные предметы и баллы вне шкалы, сохраняет совместимость с прежними ответами", () => {
    for (const exams of [
      { Математика: 120 },
      { Алгебра: 42 },
      { История: -1 },
    ]) {
      const invalid = {
        ...turn,
        answer: {
          ...turn.answer,
          draft: { referenceFunding: "budget", exams },
        },
      };
      expect(historySchema.safeParse([invalid]).success).toBe(false);
    }
    const old = [
      { question: turn.question, answer: { ...turn.answer, draft: undefined } },
    ];
    vi.stubGlobal("sessionStorage", { getItem: () => JSON.stringify(old) });
    expect(storedHistory("previousVersion")).toHaveLength(1);
    expect(matchHref(old[0])).toBe("/match");
  });
});
