import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import type { NextIntake } from "@/lib/admissions/next-intake";
import { initialView, matchViewSchema } from "@/lib/catalog/view-state";
import type { Program } from "@/lib/data";
import { UpcomingIntake } from "./upcoming-intake";
import { UserStateProvider } from "./user-state-provider";

const program = {
  slug: "sample-program",
  universitySlug: "sample-university",
  code: "20.03.01",
  campus: "Москва",
  form: "Очная",
} as Program;
const source = {
  url: "https://example.org/rules.pdf",
  section: "Таблица 1",
  checkedAt: "2026-12-30T09:00:00Z",
  sha256: "a".repeat(64),
};
const intake: NextIntake = {
  year: 2027,
  status: "verified",
  funding: "paid",
  path: "ege",
  applicationsOpen: "2027-06-20",
  applicationsClose: "2027-08-20",
  requirements: [[{ subject: "Русский язык", minimum: 40 }]],
  source,
  achievements: {
    year: 2027,
    status: "verified",
    maximum: 7,
    source: {
      ...source,
      url: "https://example.org/achievements.pdf",
      section: "Раздел 5, с. 12",
      sha256: "b".repeat(64),
    },
  },
};

function render(data: NextIntake) {
  return renderToStaticMarkup(
    <UserStateProvider>
      <UpcomingIntake intake={data} program={program} />
    </UserStateProvider>,
  );
}

describe("Проверка минимумов будущей кампании", () => {
  it("показывает предел достижений и его источник без дополнительного поля", () => {
    for (const places of [undefined, 12]) {
      const html = render({ ...intake, places });
      expect(html).toContain("Общие достижения");
      expect(html).toContain("7 баллов");
      expect(html).toContain("Минимумы ЕГЭ проверяются отдельно");
      expect(html).toContain(
        '2027 год, <a href="https://example.org/achievements.pdf"',
      );
      expect(html).toContain("Раздел 5, с. 12");
      expect(html.match(/<input\b/g)).toHaveLength(1);
    }
  });

  it("отличает подтверждённый нулевой предел от отсутствующего", () => {
    const html = render({
      ...intake,
      achievements: { ...intake.achievements!, maximum: 0 },
    });
    expect(html).toContain("0 баллов");
    expect(html).not.toContain("В подборе укажи баллы");
  });

  it("скрывает предел при нуле мест и без отдельного подтверждения", () => {
    for (const data of [
      { ...intake, places: 0 },
      { ...intake, achievements: undefined },
    ]) {
      const html = render(data);
      expect(html).not.toContain("Общие достижения");
      expect(html).not.toContain("achievements.pdf");
      expect(html).toContain("Проверка минимумов 2027");
    }
    expect(render({ ...intake, places: 0 })).not.toContain("/match?");
  });

  it("открывает подбор с вузом и условиями конкурса из карточки", () => {
    const href = render(intake).match(/href="(\/match\?[^"]+)"/)![1];
    const url = new URL(href.replaceAll("&amp;", "&"), "https://example.org");
    const params = Object.fromEntries(url.searchParams);
    expect(params.fromIntake).toBe(program.slug);
    const view = JSON.parse(initialView(matchViewSchema, params));
    expect(view).toMatchObject({
      university: program.universitySlug,
      query: program.code,
      campus: program.campus,
      form: program.form,
      referenceFunding: intake.funding,
      year: intake.year,
    });
    expect(params.filters).not.toMatch(/scores|achievements/i);
  });
});
