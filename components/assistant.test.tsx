import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { Assistant } from "./assistant";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams({ ask: "Хочу учиться в Москве" }),
}));
vi.mock("./user-state-provider", () => ({
  useUserState: () => ({ deviceScope: "guest" }),
}));

describe("Скаут в каталоге", () => {
  it("на главной оставляет только вопрос, примеры и отправку", () => {
    const html = renderToStaticMarkup(<Assistant compact />);
    expect(html).toContain('aria-label="Спросить Скаута"');
    expect(html).toContain('placeholder="Хочу в IT, 230 баллов"');
    expect(html).not.toContain("Персональный разбор");
    expect(html).not.toContain("Хочу учиться в Москве");
  });
  it("принимает пример с главной, ожидает отправки и не включает внешнюю модель гостю", () => {
    const html = renderToStaticMarkup(<Assistant />);
    expect(html).toContain('id="scout"');
    expect(html).toContain('aria-label="Вопрос Скауту"');
    expect(html).toContain('value="Хочу учиться в Москве"');
    expect(html).toContain('aria-label="Написать Скауту"');
    expect(html).not.toContain('type="checkbox"');
    expect(html).not.toContain("Очистить чат");
  });
});
