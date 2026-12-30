import { renderToStaticMarkup } from "react-dom/server";
import { describe, it, expect, vi } from "vitest";
import { programs } from "@/lib/data";
import { ComparisonClient } from "./comparison-client";

const saved = vi.hoisted(() => ({
  comparisonIds: [] as string[],
  storageMode: "local",
}));
vi.mock("@/components/user-state-provider", () => ({
  useUserState: () => saved,
}));

describe("Сравнение кампаний", () => {
  it("скрывает неизвестный срок обучения в сравнении ГУАП", () => {
    const current = programs.find(
      (p) =>
        p.universitySlug === "russia-243" && p.duration === "Срок уточняется",
    )!;
    saved.comparisonIds = [current.id];
    const html = renderToStaticMarkup(<ComparisonClient programs={programs} />);
    expect(html).toContain(current.form);
    expect(html).not.toContain("Срок уточняется");
  });

  it("оставляет в 2027 только опубликованные условия, сохраняя исходный выбор", () => {
    const current = programs.find((p) => p.nextIntake?.year === 2027)!;
    const other = programs.find((p) => !p.nextIntake && p.tuition)!;
    saved.comparisonIds = [current.id, other.id];
    const html = renderToStaticMarkup(
      <ComparisonClient programs={programs} upcoming />,
    );
    expect(html).toContain(current.nextIntake!.source.url);
    expect(html).toContain("Минимумы ЕГЭ 2027");
    expect(html).not.toContain("Стоимость года");
    expect(html).not.toContain("/programs/" + other.slug);
    const previous = renderToStaticMarkup(
      <ComparisonClient programs={programs} />,
    );
    expect(previous).toContain("Стоимость года");
    expect(previous).toContain("/programs/" + other.slug);
    expect(previous).toContain("/compare?year=2027");
  });
});
