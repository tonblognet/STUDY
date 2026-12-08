"use client";

import Link from "next/link";
import { useMemo, type ReactNode } from "react";
import { DataStatusBadge } from "@/components/data-status";
import { Icon } from "@/components/icon";
import { useUserState } from "@/components/user-state-provider";
import { scoreHistory } from "@/lib/admissions/score-history";
import type { SourcedValue } from "@/lib/admissions/types";
import type { Program } from "@/lib/data";
import { formatNumber, formatRoubles } from "@/lib/ui/format";
import { EmptyState } from "./page-state";

type Row = {
  label: string;
  /** null — у программы этого значения нет. */
  render: (program: Program) => ReactNode | null;
  difference: (program: Program) => string | number | null;
};

function Sourced({
  field,
  text,
  tone,
}: {
  field: SourcedValue<number>;
  text: string;
  tone?: "budget" | "paid";
}) {
  return (
    <>
      <strong>
        <span className={tone ? `mark mark--${tone}` : undefined}>{text}</span>
      </strong>
      <small>
        <a href={field.sourceUrl} target="_blank" rel="noreferrer">
          {field.year} год, источник
        </a>
      </small>
      {field.status !== "verified" && <DataStatusBadge status={field.status} />}
    </>
  );
}

const rows: Row[] = [
  {
    label: "Форма и срок",
    render: (p) => (
      <>
        {p.form}
        <small>{p.duration}</small>
      </>
    ),
    difference: (p) => `${p.form}-${p.duration}`,
  },
  ...(["budget", "paid"] as const).map(
    (funding): Row => ({
      label:
        funding === "budget" ? "Проходной на бюджет" : "Проходной на платное",
      render: (p) => {
        const points = scoreHistory(p, funding).filter(
          (point) => point.value !== null,
        );
        return points.length
          ? points.map((point) => (
              <div key={point.year}>
                <a href={point.sourceUrl} target="_blank" rel="noreferrer">
                  {point.year}:{" "}
                  <strong>
                    <span className={`mark mark--${funding}`}>
                      {point.value}
                    </span>
                  </strong>
                </a>
                {point.note && <small>{point.note}</small>}
                {point.status !== "verified" && (
                  <DataStatusBadge status={point.status} />
                )}
              </div>
            ))
          : null;
      },
      difference: (p) =>
        JSON.stringify(
          scoreHistory(p, funding).map((point) => [
            point.year,
            point.value,
            point.status,
            point.note,
          ]),
        ),
    }),
  ),
  {
    label: "Бюджетные места",
    render: (p) =>
      p.budgetPlaces === null ? null : (
        <Sourced
          field={p.budgetPlacesValue}
          text={formatNumber(p.budgetPlaces)}
          tone="budget"
        />
      ),
    difference: (p) => p.budgetPlaces,
  },
  {
    label: "Платные места",
    render: (p) =>
      p.paidPlaces === null ? null : (
        <Sourced
          field={p.paidPlacesValue}
          text={formatNumber(p.paidPlaces)}
          tone="paid"
        />
      ),
    difference: (p) => p.paidPlaces,
  },
  {
    label: "Стоимость года",
    render: (p) =>
      p.tuition === null ? null : (
        <Sourced field={p.tuitionValue} text={formatRoubles(p.tuition)} />
      ),
    difference: (p) => p.tuition,
  },
  {
    label: "Экзамены",
    render: (p) => (p.subjects.length ? p.subjects.join(", ") : null),
    difference: (p) => p.subjects.join("|"),
  },
  ...(["budget", "paid"] as const).map(
    (funding): Row => ({
      label:
        funding === "budget"
          ? "Минимумы для подачи на бюджет"
          : "Минимумы для подачи на платное",
      render: (p) => {
        const items = p.examRequirements.flatMap((group) =>
          group.subjects.flatMap((subject) => {
            const point =
              funding === "paid"
                ? group.paidSubjectMinimums?.[subject]
                : group.subjectMinimums
                  ? group.subjectMinimums[subject]
                  : group.minimum;
            return point?.status === "verified" && point.value !== null
              ? [{ subject, point, key: `${group.id}:${subject}` }]
              : [];
          }),
        );
        return items.length
          ? items.map(({ subject, point, key }) => (
              <small key={key}>
                {subject}:{" "}
                <a href={point.sourceUrl} target="_blank" rel="noreferrer">
                  {point.value} ({point.year})
                </a>
              </small>
            ))
          : null;
      },
      difference: (p) =>
        JSON.stringify(
          p.examRequirements.map((group) => [
            group.subjects,
            funding === "paid"
              ? group.paidSubjectMinimums
              : (group.subjectMinimums ?? group.minimum),
          ]),
        ),
    }),
  ),
  {
    label: "ДВИ",
    render: (p) =>
      p.dvi ? (
        <>
          {p.dvi}
          {p.dviValue.status !== "verified" && (
            <DataStatusBadge status={p.dviValue.status} />
          )}
        </>
      ) : null,
    difference: (p) => p.dvi,
  },
  {
    label: "Полнота карточки",
    render: (p) => (
      <>
        <strong>{p.trust.completeness}%</strong>
        <DataStatusBadge status={p.trust.status} />
      </>
    ),
    difference: (p) => p.trust.completeness,
  },
];

export function ComparisonClient({ programs }: { programs: Program[] }) {
  const { comparisonIds, removeFromComparison, storageMode } = useUserState();
  const selected = useMemo(
    () =>
      comparisonIds
        .map((id) => programs.find((program) => program.id === id))
        .filter((program): program is Program => Boolean(program)),
    [comparisonIds, programs],
  );

  if (storageMode === "loading")
    return (
      <div className="stack" role="status" aria-busy="true">
        <p className="sr">Проверяем сохранённые программы…</p>
        <span className="skel skel--row" aria-hidden="true" />
        <span className="skel skel--row" aria-hidden="true" />
      </div>
    );

  if (!selected.length)
    return (
      <EmptyState
        title="Добавьте программы для сравнения"
        actions={
          <>
            <Link className="btn btn--small" href="/programs">
              Найти программу
            </Link>
            <Link className="btn btn--quiet btn--small" href="/match">
              Подобрать по баллам ЕГЭ
            </Link>
          </>
        }
      >
        <p>
          Нажмите «Сравнить» в результатах поиска или на странице программы.
          Здесь появится таблица условий с источниками.
        </p>
      </EmptyState>
    );

  const shown = rows
    .map((row) => ({
      row,
      cells: selected.map((program) => row.render(program)),
    }))
    .filter(({ cells }) => cells.some((cell) => cell !== null));

  return (
    <>
      <p className="cluster">
        <Link className="btn btn--quiet btn--small" href="/programs">
          Добавить программы
        </Link>
        <Link className="btn btn--small" href="/match">
          Проверить мои баллы
        </Link>
      </p>
      <div
        role="region"
        className="tbl-wrap compare"
        tabIndex={0}
        aria-label="Сравнение программ. Доступна горизонтальная прокрутка."
      >
        <table className="tbl tbl--roomy compare__table">
          <caption className="sr">
            Условия выбранных программ с годом и статусом данных
          </caption>
          <thead>
            <tr>
              <th scope="col">Показатель</th>
              {selected.map((program) => (
                <th scope="col" key={program.id} className="compare__program">
                  <Link href={`/programs/${program.slug}`}>
                    {program.title}
                  </Link>
                  <small>
                    {program.universityShort}, {program.code}
                  </small>
                  <button
                    type="button"
                    className="btn btn--icon compare__remove"
                    onClick={() => removeFromComparison(program.id)}
                    aria-label={`Удалить ${program.title} из сравнения`}
                  >
                    <Icon name="close" />
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {shown.map(({ row, cells }) => {
              const values = selected.map(row.difference);
              const differs = new Set(values.map(String)).size > 1;
              return (
                <tr
                  key={row.label}
                  className={differs ? "compare__differs" : ""}
                >
                  <th scope="row">{row.label}</th>
                  {cells.map((cell, index) => (
                    <td key={selected[index].id}>
                      {cell ?? <small>не опубликовано</small>}
                    </td>
                  ))}
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="ledger__note more">
        Перед подачей документов сверьте условия на странице программы и на
        официальном сайте вуза. «Не опубликовано» не означает, что мест нет.
      </p>
    </>
  );
}
