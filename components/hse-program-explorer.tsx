"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import type {
  HseDisplayFact,
  HseExplorerProgram,
  HseExplorerOffering,
  HseExplorerMaster,
  HseStudyMode,
  HseExplorerFilters,
} from "@/lib/hse-explorer-data";
import {
  filterHseExplorerRows,
  hseAdmissionYears,
  hseCampusNames,
  hseExplorerRows,
  hseHasKnownConditions,
  hseStudyModes,
} from "@/lib/hse-explorer-data";
import { scoreHistory } from "@/lib/admissions/score-history";
import { formatNumber, formatRoubles } from "@/lib/ui/format";

const PAGE = 12;

function latestScore(points: HseDisplayFact<number>[]) {
  return points
    .filter((point) => point.status === "verified" && point.value !== null)
    .sort((left, right) => right.year - left.year)[0];
}

/** Подтверждённое число со ссылкой на документ; неизвестное не выводится. */
function Metric({
  label,
  field,
  price = false,
  tone,
}: {
  label: string;
  field?: HseDisplayFact<number>;
  price?: boolean;
  tone?: "budget" | "paid";
}) {
  // «Не применяется» — это сведение (например, платного набора нет), а не пробел.
  if (field?.status === "not_applicable")
    return <span className="ledger__num">{label}: не применяется</span>;
  if (!field || field.status !== "verified" || field.value === null)
    return null;
  return (
    <span className="ledger__num">
      <b className={tone ? `mark mark--${tone}` : undefined}>
        <a
          href={field.sourceUrl}
          target="_blank"
          rel="noreferrer"
          title="Открыть официальный источник"
        >
          {price ? formatRoubles(field.value) : formatNumber(field.value)}
        </a>
      </b>
      {label}, {field.year}
    </span>
  );
}

export function HseProgramExplorer({
  programs,
  offerings,
  masterTuition = [],
}: {
  programs: HseExplorerProgram[];
  offerings: HseExplorerOffering[];
  masterTuition?: HseExplorerMaster[];
}) {
  const [query, setQuery] = useState("");
  const [campus, setCampus] = useState("");
  const [level, setLevel] = useState("");
  const [faculty, setFaculty] = useState("");
  const [form, setForm] = useState<HseStudyMode | "">("");
  const [funding, setFunding] = useState<HseExplorerFilters["funding"]>("");
  const [maxTuition, setMaxTuition] = useState("");
  const [year, setYear] = useState("");
  const [conditions, setConditions] =
    useState<HseExplorerFilters["conditions"]>("");
  const [limit, setLimit] = useState(PAGE);
  const rows = useMemo(
    () => hseExplorerRows(programs, offerings, masterTuition),
    [programs, offerings, masterTuition],
  );
  const filtered = filterHseExplorerRows(rows, {
    query,
    campus,
    level,
    faculty,
    form,
    funding,
    maxTuition,
    year,
    conditions,
  });
  const campuses = [
    ...new Set(rows.flatMap((row) => hseCampusNames(row.campus))),
  ].sort((a, b) => a.localeCompare(b, "ru"));
  const levels = [...new Set(rows.map((row) => row.level))];
  const faculties = [
    ...new Set(rows.flatMap((row) => (row.faculty ? [row.faculty] : []))),
  ].sort((a, b) => a.localeCompare(b, "ru"));
  const forms = (
    ["Очная", "Очно-заочная", "Заочная", "Онлайн"] as const
  ).filter((name) => rows.some((row) => hseStudyModes(row).includes(name)));
  const years = [...new Set(rows.flatMap(hseAdmissionYears))].sort(
    (a, b) => b - a,
  );
  const activeCount = [
    campus,
    level,
    faculty,
    form,
    funding,
    maxTuition,
    year,
    conditions,
  ].filter(Boolean).length;
  const change =
    <T,>(set: (value: T) => void) =>
    (value: T) => {
      set(value);
      setLimit(PAGE);
    };

  return (
    <section
      id="programs"
      className="section"
      aria-labelledby="hse-programs-heading"
    >
      <div className="section__head">
        <div>
          <h2 id="hse-programs-heading">
            Программы ВШЭ
            <span className="section__count">{formatNumber(rows.length)}</span>
          </h2>
          <p className="section__lead">
            Программы и направления всех кампусов с официальными источниками.
            Число ведёт на документ, рядом указан год.
          </p>
        </div>
        <a
          className="out"
          href="https://www.hse.ru/n/education/"
          target="_blank"
          rel="noreferrer"
        >
          Каталог ВШЭ
        </a>
      </div>
      <div className="tools">
        <div className="field">
          <label className="field__label" htmlFor="hse-query">
            Найти программу ВШЭ
          </label>
          <input
            className="input"
            id="hse-query"
            type="search"
            value={query}
            placeholder="Название, код или факультет"
            onChange={(event) => change(setQuery)(event.target.value)}
          />
        </div>
        <details className="fold">
          <summary className="fold__head">
            Фильтры
            {activeCount > 0 && (
              <span className="fold__aside">выбрано: {activeCount}</span>
            )}
          </summary>
          <div className="fold__body">
            <div className="tools__grid">
              <div className="field">
                <label className="field__label" htmlFor="hse-campus">
                  Кампус ВШЭ
                </label>
                <select
                  className="select"
                  id="hse-campus"
                  value={campus}
                  onChange={(event) => change(setCampus)(event.target.value)}
                >
                  <option value="">Все кампусы</option>
                  {campuses.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="hse-level">
                  Уровень образования ВШЭ
                </label>
                <select
                  className="select"
                  id="hse-level"
                  value={level}
                  onChange={(event) => change(setLevel)(event.target.value)}
                >
                  <option value="">Все уровни</option>
                  {levels.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="hse-faculty">
                  Подразделение ВШЭ
                </label>
                <select
                  className="select"
                  id="hse-faculty"
                  value={faculty}
                  onChange={(event) => change(setFaculty)(event.target.value)}
                >
                  <option value="">Все подразделения</option>
                  {faculties.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="hse-form">
                  Форма обучения ВШЭ
                </label>
                <select
                  className="select"
                  id="hse-form"
                  value={form}
                  onChange={(event) =>
                    change(setForm)(event.target.value as HseStudyMode | "")
                  }
                >
                  <option value="">Любая форма</option>
                  {forms.map((name) => (
                    <option key={name}>{name}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="hse-funding">
                  Оплата обучения ВШЭ
                </label>
                <select
                  className="select"
                  id="hse-funding"
                  value={funding}
                  onChange={(event) =>
                    change(setFunding)(
                      event.target.value as HseExplorerFilters["funding"],
                    )
                  }
                >
                  <option value="">Любой вариант</option>
                  <option value="budget">Есть бюджетные места</option>
                  <option value="paid">Есть платные места</option>
                </select>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="hse-max-tuition">
                  Стоимость года до, ₽
                </label>
                <input
                  className="input input--num"
                  id="hse-max-tuition"
                  type="number"
                  min="0"
                  step="10000"
                  inputMode="numeric"
                  value={maxTuition}
                  placeholder="Без ограничения"
                  aria-describedby="hse-filter-evidence"
                  onChange={(event) =>
                    change(setMaxTuition)(event.target.value)
                  }
                />
              </div>
              <div className="field">
                <label className="field__label" htmlFor="hse-year">
                  Год набора ВШЭ
                </label>
                <select
                  className="select"
                  id="hse-year"
                  value={year}
                  onChange={(event) => change(setYear)(event.target.value)}
                >
                  <option value="">Все годы, включая неуказанные</option>
                  {years.map((value) => (
                    <option key={value}>{value}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="hse-conditions">
                  Известные условия ВШЭ
                </label>
                <select
                  className="select"
                  id="hse-conditions"
                  value={conditions}
                  onChange={(event) =>
                    change(setConditions)(
                      event.target.value as HseExplorerFilters["conditions"],
                    )
                  }
                >
                  <option value="">Все записи</option>
                  <option value="known">Есть подтверждённые условия</option>
                  <option value="needs-review">Условия нужно сверить</option>
                </select>
              </div>
            </div>
            <p id="hse-filter-evidence" className="field__hint">
              Места, стоимость года и год набора фильтруются по подтверждённым
              данным. Цены отдельных курсов не считаются годовой стоимостью.
              Неизвестные значения остаются в общей выдаче. Онлайн может
              сочетаться с очной формой.
            </p>
          </div>
        </details>
      </div>
      <div className="result-bar">
        <p className="result-bar__count" role="status">
          Найдено программ и направлений {filtered.length} из {rows.length}
        </p>
        {(query || activeCount > 0) && (
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setQuery("");
              setCampus("");
              setLevel("");
              setFaculty("");
              setForm("");
              setFunding("");
              setMaxTuition("");
              setYear("");
              setConditions("");
              setLimit(PAGE);
            }}
          >
            Сбросить фильтры
          </button>
        )}
      </div>
      {filtered.length > 0 && (
        <ol className="ledger">
          {filtered.slice(0, limit).map((row) => {
            const tuition =
              row.program?.tuitionValue ??
              row.masterTuition?.tuition ??
              row.admission?.annualTuition;
            const budgetPlaces =
              row.program?.budgetPlacesValue ??
              row.masterTuition?.budgetPlaces ??
              row.admission?.budgetPlaces;
            const paidPlaces =
              row.program?.paidPlacesValue ??
              row.masterTuition?.paidPlaces ??
              row.admission?.paidPlaces;
            const exams =
              row.masterTuition?.exams.status === "verified" &&
              row.masterTuition.exams.value
                ? row.masterTuition.exams
                : !row.masterTuition &&
                    row.admission?.exams?.status === "verified" &&
                    row.admission.exams.value
                  ? row.admission.exams
                  : null;
            const prior = row.admission?.priorEducation;
            return (
              <li className="ledger__row" key={row.id}>
                <div className="stack stack--tight">
                  <h3 className="ledger__title">
                    {row.program ? (
                      <Link
                        href={`/programs/${row.program.slug}`}
                        aria-label={`Условия поступления и проверка баллов — ${row.title}`}
                      >
                        {row.title}
                      </Link>
                    ) : (
                      row.title
                    )}
                  </h3>
                  {row.faculty && <p className="ledger__sub">{row.faculty}</p>}
                  {!row.program &&
                    row.offering?.profile &&
                    row.offering.profile !== row.title && (
                      <p className="ledger__sub">{row.offering.profile}</p>
                    )}
                  <p className="ledger__meta">
                    <b>{row.code}</b>
                    <span>{row.level}</span>
                    <span>{row.campus}</span>
                    <span>{row.form}</span>
                    {row.duration && <span>{row.duration}</span>}
                  </p>
                  {exams && (
                    <p className="ledger__note">
                      Испытания {exams.year} года:{" "}
                      <a
                        href={exams.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {exams.value}
                      </a>
                    </p>
                  )}
                  {prior?.status === "verified" && prior.value && (
                    <p className="ledger__note">
                      Предыдущее образование:{" "}
                      <a
                        href={prior.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {prior.value}
                      </a>
                    </p>
                  )}
                  {row.admission?.schoolBase && (
                    <p className="ledger__note">
                      На базе {row.admission.schoolBase} классов.
                    </p>
                  )}
                  {row.admission?.note && (
                    <p className="ledger__note">{row.admission.note}</p>
                  )}
                  {row.masterTuition && (
                    <p className="ledger__note">
                      Перечень стоимости для поступающих в{" "}
                      {row.masterTuition.tuition.year} году.
                    </p>
                  )}
                  {!row.program &&
                    !row.masterTuition &&
                    row.offering?.publishedPrice && (
                      <p className="ledger__note">
                        Стоимость в каталоге вуза:{" "}
                        <a
                          href={row.offering.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          {formatNumber(row.offering.publishedPrice.amount)}{" "}
                          {row.offering.publishedPrice.currency}
                          {row.offering.publishedPrice.period
                            ? `, ${row.offering.publishedPrice.period}`
                            : ", период оплаты не указан"}
                        </a>
                      </p>
                    )}
                </div>
                <div className="stack stack--tight">
                  <p className="ledger__nums">
                    <Metric label="в год" field={tuition} price />
                    <Metric label="мест, бюджет" field={budgetPlaces} />
                    <Metric label="мест, платное" field={paidPlaces} />
                    {row.program && (
                      <>
                        <Metric
                          label="проходной, бюджет"
                          tone="budget"
                          field={latestScore(
                            scoreHistory(row.program, "budget"),
                          )}
                        />
                        <Metric
                          label="проходной, платное"
                          tone="paid"
                          field={latestScore(scoreHistory(row.program, "paid"))}
                        />
                      </>
                    )}
                  </p>
                  <p className="ledger__side">
                    {hseHasKnownConditions(row) && (
                      <span className="tag tag--main">
                        Есть подтверждённые условия
                      </span>
                    )}
                    {row.program ? (
                      <Link href={`/programs/${row.program.slug}`}>
                        Условия и проверка баллов
                      </Link>
                    ) : (
                      <>
                        {row.programUrl && (
                          <a
                            className="out"
                            href={row.programUrl}
                            target="_blank"
                            rel="noreferrer"
                          >
                            Страница программы
                          </a>
                        )}
                        <a
                          className="out"
                          href={row.sourceUrl}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Официальный перечень
                        </a>
                      </>
                    )}
                  </p>
                </div>
              </li>
            );
          })}
        </ol>
      )}
      {filtered.length === 0 && (
        <div className="state">
          <h3 className="state__title">Программы не найдены</h3>
          <p className="state__text">Измените запрос или фильтры.</p>
        </div>
      )}
      {filtered.length > limit && (
        <p className="more">
          <button
            className="btn btn--quiet"
            type="button"
            onClick={() => setLimit((current) => current + PAGE)}
          >
            Показать ещё {Math.min(PAGE, filtered.length - limit)}
          </button>
        </p>
      )}
    </section>
  );
}
