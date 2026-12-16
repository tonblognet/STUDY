import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Assistant } from "./assistant";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams({ ask: "Хочу учиться в Москве" }),
}));
vi.mock("./user-state-provider", () => ({
  useUserState: () => ({ deviceScope: "guest" }),
}));

describe("Макс в каталоге", () => {
  it("принимает пример с главной, ожидает отправки и не включает внешнюю модель гостю", () => {
    const html = renderToStaticMarkup(<Assistant />);
    expect(html).toContain('id="max"');
    expect(html).toContain('aria-label="Вопрос Максу"');
    expect(html).toContain('value="Хочу учиться в Москве"');
    expect(html).toContain('aria-label="Написать Максу"');
    expect(html).not.toContain('type="checkbox"');
    expect(html).not.toContain("Очистить чат");
  });
});
