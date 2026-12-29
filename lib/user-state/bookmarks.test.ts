import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  clearLocalUserState,
  readLocalUserState,
  STORAGE_KEYS,
  writeLocalUserState,
} from "@/lib/admissions/storage";
import {
  bookmarkHref,
  directionCodes,
  isCatalogSearch,
  maxBookmarks,
  searchTitle,
  type Bookmark,
} from "./bookmarks";
import { getUnimportedGuestState } from "./guest-import";
import { mergeUserStates } from "./merge";
import { readHistory, rememberSearch, writeHistory } from "./search-history";
import { EMPTY_USER_STATE } from "./types";
import { normalizeUserState, userStateSchema } from "./validation";

const university = { kind: "university", slug: "mgu", title: "МГУ" } as const;
const direction = {
  kind: "direction",
  code: "01.03.01",
  title: "Математика",
} as const;
const query = new URLSearchParams({
  q: "физика",
  city: "Москва",
  funding: "budget",
  page: "4",
});
const search = { kind: "search", href: `/programs?${query}` } as const;
const state = {
  ...EMPTY_USER_STATE,
  bookmarks: [university, direction, search],
};

describe("закладки каталога", () => {
  it("сохраняет параметры поиска, коды и ссылки на вузы при смене устройства", () => {
    expect(userStateSchema.parse(state)).toEqual(state);
    expect(normalizeUserState(state, new Set())).toEqual(state);
    expect(state.bookmarks.map(bookmarkHref)).toEqual([
      "/universities/mgu",
      "/programs?q=01.03.01&view=universities",
      search.href,
    ]);
    expect(searchTitle(search.href)).toBe(
      "Программы · «физика» · Москва · Бюджет · Стр. 4",
    );
    expect(directionCodes("01.03.01 / 01.03.04 / 01.03.01")).toEqual([
      "01.03.01",
      "01.03.04",
    ]);
    expect(directionCodes("Код не указан")).toEqual([]);
    expect(directionCodes("5.1.1.")).toEqual(["5.1.1."]);
  });

  it("переживает старый клиент, но очищается явным действием", () => {
    expect(normalizeUserState(EMPTY_USER_STATE, new Set(), state)).toEqual(
      state,
    );
    expect(
      normalizeUserState({ ...state, bookmarks: [] }, new Set(), state),
    ).toEqual(EMPTY_USER_STATE);
  });

  it("объединяет записи по адресу и типу, учитывает лимит и потерянные при импорте записи", () => {
    const updated = { ...university, title: "МГУ им. М.В. Ломоносова" };
    const server = { ...EMPTY_USER_STATE, bookmarks: [updated] };
    const merged = mergeUserStates(server, state);
    expect(merged.bookmarks).toEqual([updated, direction, search]);
    expect(getUnimportedGuestState(state, merged)).toEqual(EMPTY_USER_STATE);
    const full = {
      ...EMPTY_USER_STATE,
      bookmarks: Array.from({ length: maxBookmarks }, (_, i) => ({
        ...university,
        slug: `u-${i}`,
      })),
    };
    expect(mergeUserStates(full, state)).toEqual(full);
    expect(getUnimportedGuestState(state, full)).toEqual(state);
  });

  it("не даёт превратить закладку в произвольную ссылку или сохранить параметры чата", () => {
    for (const href of [
      "https://example.org",
      "//example.org",
      "javascript:alert(1)",
      "/programs?ask=text",
      "/programs?q=a&q=b",
      "/programs?q=a#bad",
      "/programs",
      "/account?x=y",
      "/programs?q=",
    ]) {
      expect(isCatalogSearch(href)).toBe(false);
      expect(
        userStateSchema.safeParse({
          ...state,
          bookmarks: [{ ...search, href }],
        }).success,
      ).toBe(false);
    }
    expect(isCatalogSearch("/universities?region=test&sort=name")).toBe(true);
    expect(isCatalogSearch("/colleges?city=city&ownership=public")).toBe(true);
    expect(isCatalogSearch("/colleges?year=2027&grade=9")).toBe(true);
    expect(isCatalogSearch("/programs?year=2027&funding=paid")).toBe(true);
    expect(isCatalogSearch("/programs?grade=11")).toBe(false);
    expect(isCatalogSearch("/colleges?year=2027&grade=10")).toBe(false);
    expect(
      userStateSchema.safeParse({
        ...state,
        bookmarks: [{ ...university, slug: "../login" }],
      }).success,
    ).toBe(false);
    expect(
      userStateSchema.safeParse({
        ...state,
        bookmarks: [{ ...direction, code: "01.03.01&ask=123" }],
      }).success,
    ).toBe(false);
  });
});

describe("данные браузера", () => {
  const values = new Map<string, string>();
  beforeEach(() => {
    values.clear();
    vi.stubGlobal("window", {
      localStorage: {
        getItem: (key: string) => values.get(key) ?? null,
        setItem: (key: string, value: string) => values.set(key, value),
        removeItem: (key: string) => values.delete(key),
      },
      dispatchEvent: vi.fn(),
    });
  });
  afterEach(() => vi.unstubAllGlobals());

  it("восстанавливает из гостевых закладок только корректные адреса", () => {
    writeLocalUserState(state);
    expect(readLocalUserState()).toEqual(state);
    const invalid: Bookmark = { ...search, href: "//example.org" };
    values.set(
      STORAGE_KEYS.bookmarks,
      JSON.stringify([invalid, false, ...state.bookmarks]),
    );
    expect(readLocalUserState()).toEqual(state);
    clearLocalUserState();
    expect(readLocalUserState()).toEqual(EMPTY_USER_STATE);
  });

  it("сохраняет десять недавних поисков, отдельно у гостя и каждого аккаунта", () => {
    for (let i = 0; i < 12; i++) rememberSearch("guest", `/programs?q=${i}`);
    rememberSearch("guest", "/programs?q=8");
    rememberSearch("guest", "/programs");
    rememberSearch("guest", "/programs?ask=private");
    rememberSearch("account-a", search.href);
    const history = readHistory("guest");
    expect(history).toHaveLength(10);
    expect(history[0]).toBe("/programs?q=8");
    expect(history).not.toContain("/programs?q=1");
    expect(new Set(history).size).toBe(10);
    expect(readHistory("account-b")).toEqual([]);
    expect(readHistory("account-a")).toEqual([search.href]);
    expect(readLocalUserState()).toEqual(EMPTY_USER_STATE);
    writeHistory("guest", history.slice(1));
    expect(readHistory("guest")).toHaveLength(9);
    writeHistory("guest", []);
    expect(readHistory("guest")).toEqual([]);
    expect(readHistory("account-a")).toEqual([search.href]);
  });
});
