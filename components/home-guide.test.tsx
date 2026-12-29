import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";
import { CampusPanorama } from "./campus-panorama";
import { HomeGuide } from "./home-guide";

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("./user-state-provider", () => ({
  useUserState: () => ({ deviceScope: "guest" }),
}));

describe("Главная страница", () => {
  it("связывает панораму с городами из текущего каталога и не заполняет пропуски", () => {
    const html = renderToStaticMarkup(
      <CampusPanorama cities={{ mgu: "Город из каталога" }} />,
    );
    expect(html).toContain('aria-label="МГУ Город из каталога"');
    expect(html).toContain('class="campus__city">Город из каталога');
    expect(html).toContain('aria-label="СПбГУ"');
    expect(html).toContain('href="/universities/mgu"');
    expect(html).toContain('href="#assistant"');
  });

  it("предлагает сразу задать вопрос или перейти к обычному поиску", () => {
    const html = renderToStaticMarkup(<HomeGuide />);
    expect(html).toContain('id="assistant"');
    expect(html).toContain('aria-label="Вопрос Скауту"');
    expect(html).toContain('aria-label="Спросить Скаута"');
    expect(html).toContain('href="/programs#scout"');
    expect(html).toContain('href="#finder"');
    expect(html).not.toContain("?ask=");
  });
});
