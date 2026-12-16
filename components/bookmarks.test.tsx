import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { AccountBookmarks } from "./account-bookmarks";
import {
  DirectionBookmark,
  SearchBookmark,
  UniversityBookmark,
} from "./bookmarks";

vi.mock("./user-state-provider", () => ({
  useUserState: () => ({
    deviceScope: "guest",
    storageMode: "local",
    bookmarks: [
      { kind: "university", slug: "hse", title: "ВШЭ" },
      { kind: "direction", code: "01.03.01", title: "Математика" },
      { kind: "search", href: "/programs?q=math&form=full" },
    ],
  }),
}));

describe("сохранённое", () => {
  it("отмечает сохранённые вузы, направления и запросы, не отправляя форму", () => {
    const html = renderToStaticMarkup(
      <>
        <UniversityBookmark slug="hse" title="ВШЭ" />
        <DirectionBookmark code="01.03.01" title="Другой профиль" />
        <SearchBookmark href="/programs?q=math&form=full" />
        <DirectionBookmark code="Код не указан" title="Скрыто" />
        <SearchBookmark href="/programs" />
      </>,
    );
    expect(html.match(/type="button"/g)).toHaveLength(3);
    expect(html.match(/aria-pressed="true"/g)).toHaveLength(3);
    expect(html).not.toContain("Скрыто");
  });

  it("показывает в кабинете исходные адреса и доступные кнопки удаления", () => {
    const html = renderToStaticMarkup(<AccountBookmarks />);
    expect(html).toContain('href="/universities/hse"');
    expect(html).toContain('href="/programs?q=01.03.01&amp;view=universities"');
    expect(html).toContain('href="/programs?q=math&amp;form=full"');
    expect(html).toContain("Программы · «math» · Очная");
    expect(html.match(/aria-label="Удалить из сохранённого/g)).toHaveLength(3);
    expect(html).not.toContain("Недавние поиски");
  });
});
