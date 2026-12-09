import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { ProgramDecisionPage } from "./program-decision-page";
import { UserStateProvider } from "./user-state-provider";
import { AccountSavedPrograms } from "./account-saved-programs";
import { AdditionalExamInputs } from "./additional-exam-inputs";
import { HistoryChart } from "./history-chart";
import { SourcedMetric } from "./data-status";
import { programs } from "../lib/data";

const renderWithState = (node: React.ReactNode) =>
  renderToStaticMarkup(<UserStateProvider>{node}</UserStateProvider>);

describe("ключевые интерфейсы", () => {
  it("различает ДВИ одноимённых программ по факультету и ссылке", () => {
    const economics = programs.filter(
      (p) => p.universitySlug === "mgu" && p.code === "38.03.01",
    );
    expect(economics.length).toBeGreaterThan(1);
    const html = renderToStaticMarkup(
      <AdditionalExamInputs
        programs={economics}
        profile={{
          id: "test",
          name: "Test",
          scores: {},
          individualAchievements: 0,
          updatedAt: "2026-10-02T00:00:00.000Z",
        }}
        onChange={() => {}}
      />,
    );
    for (const program of economics) {
      expect(program.faculty).toBeTruthy();
      expect(html).toContain(program.faculty);
      expect(html).toContain(`href="/programs/${program.slug}"`);
    }
  });
  it("страница программы отвечает на три вопроса и показывает источник", () => {
    const html = renderWithState(<ProgramDecisionPage program={programs[0]} />);
    expect(html).toContain("Подхожу ли я?");
    expect(html).toContain("Что сдавать?");
    expect(html).toContain("Сколько стоит?");
    expect(html).toContain("Откуда взяты данные");
    expect(html).toContain("Сообщить об ошибке");
  });

  it("показывает бюджет и платное зачисление отдельно с годом и источником", () => {
    const base = programs.find((program) => program.slug === "hse-economics")!;
    const budget = { ...base.passingScoreValue, year: 2025, value: 282 };
    const paid = {
      ...budget,
      value: 250,
      sourceUrl: "https://ba.hse.ru/result2025",
    };
    const html = renderWithState(
      <ProgramDecisionPage
        program={{
          ...base,
          passingHistory: [budget],
          paidPassingHistory: [paid],
        }}
      />,
    );
    expect(html).toMatch(/Проходной балл на бюджет[\s\S]*?>2025<[\s\S]*?>282</);
    expect(html).toMatch(
      /Проходной балл на платное обучение[\s\S]*?>2025<[\s\S]*?>250<[\s\S]*?href="https:\/\/ba\.hse\.ru\/result2025"/,
    );
    // The page header repeats the latest result of each basis with its year;
    // the label precedes its value in the markup.
    expect(html).toMatch(
      /Проходной балл, бюджет<\/dt>[\s\S]{0,120}?mark mark--budget">282</,
    );
    expect(html).toMatch(
      /Проходной балл, платное<\/dt>[\s\S]{0,120}?mark mark--paid">250</,
    );
    expect(html).toContain("Что сдавать?");
  });

  it("поля проверки баллов связаны с подписями", () => {
    const base = programs.find((program) => program.slug === "hse-economics")!;
    const html = renderWithState(<ProgramDecisionPage program={base} />);
    const ids = [...html.matchAll(/<input[^>]*id="(score-[^"]+)"/g)].map(
      (match) => match[1],
    );
    expect(ids.length).toBeGreaterThan(1);
    for (const id of ids) expect(html).toContain(`for="${id}"`);
    expect(html).toContain("Основа для проверки баллов");
  });

  it("неизвестное значение не выводится, а «не применяется» остаётся сведением", () => {
    const field = programs[0].tuitionValue;
    const unknown = renderToStaticMarkup(
      <SourcedMetric
        label="Стоимость года"
        field={{ ...field, value: null, status: "not_published" }}
      />,
    );
    expect(unknown).toBe("");
    const none = renderToStaticMarkup(
      <SourcedMetric
        label="Платные места"
        field={{ ...field, value: null, status: "not_applicable" }}
      />,
    );
    expect(none).toContain("Не применяется");
    expect(none).toContain("Платные места");
    const known = renderToStaticMarkup(
      <SourcedMetric
        label="Стоимость года"
        field={{ ...field, value: 480000, status: "verified", year: 2026 }}
        format={(value) => `${value} ₽`}
      />,
    );
    expect(known).toContain("480000 ₽");
    expect(known).toContain("2026 год");
    expect(known).toContain(`href="${field.sourceUrl}"`);
  });

  it("история показателя пропускает неопубликованные годы и не рисуется без значений", () => {
    const point = {
      ...programs[0].passingScoreValue,
      status: "verified" as const,
    };
    expect(
      renderToStaticMarkup(
        <HistoryChart
          title="Проходной балл"
          points={[{ ...point, year: 2025, value: null }]}
        />,
      ),
    ).toBe("");
    const html = renderToStaticMarkup(
      <HistoryChart
        title="Проходной балл"
        points={[
          { ...point, year: 2024, value: 270 },
          { ...point, year: 2025, value: null },
          { ...point, year: 2026, value: 282 },
        ]}
      />,
    );
    expect(html).toContain("выросло на 12");
    expect(html.match(/class="history__row"/g)).toHaveLength(2);
    expect(html).not.toContain(">2025<");
  });

  it("личный кабинет показывает избранное и сравнение как отдельные списки", () => {
    const html = renderWithState(<AccountSavedPrograms programs={programs} />);
    expect(html).toContain("Сохранённые программы");
    expect(html).toContain("Избранное");
    expect(html).toContain("Сравнение");
  });
});
