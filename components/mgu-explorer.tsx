"use client";

import { useState } from "react";
import Link from "next/link";
import type { MguPassingScoreRecord } from "@/lib/mgu-data";
import type { ExamRequirement, SourcedValue } from "@/lib/admissions/types";
import type { Program } from "@/lib/data";
import { formatRoubles } from "@/lib/ui/format";
import { SourcedMetric } from "./data-status";
import { ProgramRequirement } from "./program-requirement";
import { ProgramContacts } from "./program-contacts";

export type MguProgramRow = {
  slug: string;
  title: string;
  faculty: string;
  code: string;
  level: string;
  description: string;
  budget: number | null;
  paid: number | null;
  budgetSource: SourcedValue<number>;
  paidSource: SourcedValue<number>;
  exams: string[];
  page: number;
  special: number | null;
  separate: number | null;
  target: number | null;
  requirements: ExamRequirement[];
  dviMinimum?: SourcedValue<number>;
  tuition: SourcedValue<number>;
  duration?: SourcedValue<string>;
  contact?: Program["admissionsContact"];
  sourceUrl: string;
};

const catalogSource = "https://cpk.msu.ru/files/2026/kcp_bak.pdf";
const matches = (value: string, query: string) =>
  value
    .toLocaleLowerCase("ru-RU")
    .replaceAll("ё", "е")
    .includes(query.trim().toLocaleLowerCase("ru-RU").replaceAll("ё", "е"));

const PAGE = 12;

export function MguPrograms({ rows }: { rows: MguProgramRow[] }) {
  const [query, setQuery] = useState("");
  const [faculty, setFaculty] = useState("");
  const [limit, setLimit] = useState(PAGE);
  const faculties = [...new Set(rows.map((row) => row.faculty))].sort((a, b) =>
    a.localeCompare(b, "ru"),
  );
  const visible = rows.filter(
    (row) =>
      (!faculty || row.faculty === faculty) &&
      matches(
        `${row.title} ${row.code} ${row.faculty} ${row.description}`,
        query,
      ),
  );
  return (
    <section
      id="programs"
      className="section"
      aria-labelledby="mgu-programs-heading"
    >
      <div className="section__head">
        <div>
          <h2 id="mgu-programs-heading">
            Найдите своё направление
            <span className="section__count">{rows.length}</span>
          </h2>
          <p className="section__lead">
            Приём 2026 года, бакалавриат и специалитет: {rows.length} конкурсных
            групп, включая объединённые конкурсы. Число мест относится ко всей
            указанной группе. Магистратура, второе высшее и филиалы сюда не
            входят.
          </p>
        </div>
        <a
          className="out"
          href={catalogSource}
          target="_blank"
          rel="noreferrer"
        >
          План приёма МГУ
        </a>
      </div>
      <div className="tools">
        <div className="tools__grid">
          <div className="field">
            <label className="field__label" htmlFor="mgu-query">
              Программа или код
            </label>
            <input
              className="input"
              id="mgu-query"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(PAGE);
              }}
              placeholder="Например, физика или 38.03.01"
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="mgu-faculty">
              Факультет
            </label>
            <select
              className="select"
              id="mgu-faculty"
              value={faculty}
              onChange={(e) => {
                setFaculty(e.target.value);
                setLimit(PAGE);
              }}
            >
              <option value="">Все факультеты и школы</option>
              {faculties.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
        </div>
      </div>
      <div className="result-bar">
        <p className="result-bar__count" role="status">
          Найдено групп: {visible.length} из {rows.length}
        </p>
        {(query || faculty) && (
          <button
            type="button"
            className="link-btn"
            onClick={() => {
              setQuery("");
              setFaculty("");
              setLimit(PAGE);
            }}
          >
            Сбросить
          </button>
        )}
      </div>
      {visible.slice(0, limit).map((row) => {
        const quotas = [
          ["Особая квота", row.special],
          ["Отдельная квота", row.separate],
          ["Детализированная целевая квота", row.target],
        ].filter((entry): entry is [string, number] => entry[1] !== null);
        return (
          <details className="fold mgu-program" key={row.slug}>
            <summary className="fold__head">
              <span className="stack stack--tight">
                <span className="ledger__title">{row.title}</span>
                <span className="ledger__meta">
                  <b>{row.code}</b>
                  <span>{row.faculty}</span>
                  <span>{row.level}, очная</span>
                </span>
                <span className="ledger__nums">
                  {row.budget !== null && (
                    <span className="ledger__num">
                      <b className="mark mark--budget">{row.budget}</b>мест,
                      бюджет
                    </span>
                  )}
                  {row.paid !== null && (
                    <span className="ledger__num">
                      <b className="mark mark--paid">{row.paid}</b>мест, платное
                    </span>
                  )}
                </span>
              </span>
            </summary>
            <div className="fold__body stack">
              <p>{row.description}</p>
              <div className="cols">
                <div className="stack stack--tight">
                  <h4>Вступительные испытания</h4>
                  <ol className="bullets">
                    {row.exams.map((exam, index) => (
                      <li key={index}>{exam}</li>
                    ))}
                  </ol>
                  <p className="ledger__note">
                    Числа в скобках — приоритеты испытаний. Минимальные баллы
                    установлены{" "}
                    <a
                      className="out"
                      href="https://cpk.msu.ru/files/2026/minimum.pdf"
                      target="_blank"
                      rel="noreferrer"
                    >
                      отдельным документом МГУ
                    </a>
                    .
                  </p>
                </div>
                {quotas.length > 0 && (
                  <div className="stack stack--tight">
                    <h4>Квоты внутри бюджета</h4>
                    <dl className="spec">
                      {quotas.map(([label, value]) => (
                        <div className="spec__row" key={label}>
                          <dt className="spec__key">{label}</dt>
                          <dd className="spec__val">{value}</dd>
                        </div>
                      ))}
                    </dl>
                    <p className="ledger__note">
                      Квоты входят в бюджетные места. Итоговое число мест общего
                      конкурса требует отдельной сверки.
                    </p>
                  </div>
                )}
              </div>
              <dl className="facts">
                <SourcedMetric
                  label="Бюджетные места"
                  field={row.budgetSource}
                  tone="budget"
                />
                <SourcedMetric
                  label="Платные места"
                  field={row.paidSource}
                  tone="paid"
                />
                <SourcedMetric
                  label="Стоимость года, граждане РФ"
                  field={row.tuition}
                  format={formatRoubles}
                />
                {row.duration && (
                  <SourcedMetric
                    label="Срок очного обучения"
                    field={row.duration}
                  />
                )}
                {row.dviMinimum && (
                  <SourcedMetric label="Минимум ДВИ" field={row.dviMinimum} />
                )}
              </dl>
              {row.requirements.length > 0 && (
                <>
                  <h4>Минимальные баллы для участия в конкурсе</h4>
                  <div className="req-list">
                    {row.requirements.map((requirement) => (
                      <ProgramRequirement
                        key={requirement.id}
                        requirement={requirement}
                      />
                    ))}
                  </div>
                </>
              )}
              {row.contact && <ProgramContacts contact={row.contact} />}
              <p className="cluster">
                <Link
                  prefetch={false}
                  href={`/programs/${row.slug}`}
                  className="btn btn--small"
                >
                  Открыть страницу программы
                </Link>
                <a
                  className="out"
                  href={`${row.sourceUrl}#page=${row.page}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Источник, страница {row.page}
                </a>
              </p>
            </div>
          </details>
        );
      })}
      {visible.length > limit && (
        <p className="more">
          <button
            type="button"
            className="btn btn--quiet"
            onClick={() => setLimit(limit + PAGE)}
          >
            Показать ещё программы: {Math.min(PAGE, visible.length - limit)}
          </button>
        </p>
      )}
      {!visible.length && (
        <div className="state">
          <h3 className="state__title">По этому запросу программ нет</h3>
          <p className="state__text">
            Попробуйте другой факультет или более короткое название.
          </p>
        </div>
      )}
    </section>
  );
}

export function MguScoreArchive({
  records,
}: {
  records: MguPassingScoreRecord[];
}) {
  const [year, setYear] = useState(2025);
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(30);
  const years = [...new Set(records.map((row) => row.year))].sort(
    (a, b) => b - a,
  );
  const found = records.filter(
    (row) =>
      row.year === year &&
      matches(`${row.program} ${row.faculty} ${row.code ?? ""}`, query),
  );
  return (
    <section
      id="archive"
      className="section"
      aria-labelledby="mgu-archive-heading"
    >
      <div className="section__head">
        <div>
          <h2 id="mgu-archive-heading">Как менялись проходные баллы</h2>
          <p className="section__lead">
            Официальный архив 2011–2025. Это результаты прошлых кампаний на
            бюджет, а не гарантия поступления. Названия, состав испытаний и
            шкалы менялись. Сохраняем названия соответствующего года;
            сопоставлять разные шкалы напрямую нельзя. Итоги 2026 года пока не
            внесены.
          </p>
        </div>
        <a
          className="out"
          href="https://cpk.msu.ru/legal"
          target="_blank"
          rel="noreferrer"
        >
          Архив МГУ
        </a>
      </div>
      <div className="tools">
        <div className="tools__grid">
          <div className="field">
            <label className="field__label" htmlFor="mgu-archive-year">
              Год поступления
            </label>
            <select
              className="select"
              id="mgu-archive-year"
              value={year}
              onChange={(e) => {
                setYear(Number(e.target.value));
                setLimit(30);
              }}
            >
              {years.map((y) => (
                <option key={y} value={y}>
                  {y}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="mgu-archive-query">
              Поиск в архиве
            </label>
            <input
              className="input"
              id="mgu-archive-query"
              type="search"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(30);
              }}
              placeholder="Программа или факультет"
            />
          </div>
        </div>
      </div>
      <p className="result-bar__count" role="status">
        Записей за {year}: {found.length}
      </p>
      {found.length > 0 && (
        <div className="tbl-wrap">
          <table className="tbl">
            <thead>
              <tr>
                <th scope="col">Программа</th>
                <th scope="col" className="num">
                  Балл
                </th>
                <th scope="col">Шкала и источник</th>
              </tr>
            </thead>
            <tbody>
              {found.slice(0, limit).map((row, index) => (
                <tr key={`${year}-${index}-${row.program}`}>
                  <th scope="row">
                    {row.program}
                    <small>
                      {row.faculty}
                      {row.code ? `, ${row.code}` : ""}
                    </small>
                    {row.firstWaveScore !== null && (
                      <small>
                        Первая волна: {row.firstWaveScore}
                        {row.secondWaveScore !== null
                          ? `, вторая волна: ${row.secondWaveScore}`
                          : ""}
                      </small>
                    )}
                    {row.program === "МАТЕМАТИКА" && year === 2025 && (
                      <small>
                        В сводке МГУ — 322,{" "}
                        <a
                          href="https://pk.math.msu.ru/abiturientam/speczialitet/prohodnye-bally-proshlyh-let/"
                          target="_blank"
                          rel="noreferrer"
                        >
                          на сайте мехмата — 324
                        </a>
                        . Есть расхождение источников.
                      </small>
                    )}
                  </th>
                  <td className="num">
                    {row.score !== null ? (
                      <strong>
                        <span className="mark mark--budget">{row.score}</span>
                      </strong>
                    ) : (
                      row.rawScore || "нет значения в таблице"
                    )}
                  </td>
                  <td>
                    {row.maxScore ? `из ${row.maxScore}` : ""}
                    <small>
                      <a href={row.sourceUrl} target="_blank" rel="noreferrer">
                        Источник {year}
                      </a>
                    </small>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {!found.length && (
        <div className="state">
          <h3 className="state__title">В выбранном году такой записи нет</h3>
          <p className="state__text">Измените запрос или год.</p>
        </div>
      )}
      {found.length > limit && (
        <p className="more">
          <button
            type="button"
            className="btn btn--quiet"
            onClick={() => setLimit(limit + 30)}
          >
            Показать ещё, осталось {found.length - limit}
          </button>
        </p>
      )}
      <p className="ledger__note more">
        В 2015–2016 годах итоговый ориентир — вторая волна, а при отсутствии её
        значения — первая. В ряде старых строк объединены несколько направлений;
        исходная запись сохранена. В шкале источника балл может превышать число
        баллов за испытания из-за индивидуальных достижений.
      </p>
    </section>
  );
}

export function MguMap() {
  const [loaded, setLoaded] = useState(false);
  const address = encodeURIComponent("Москва, Ленинские горы, 1");
  // Yandex geocoding of the officially sourced street address, checked 2026-09-08.
  // Keep the viewport on the building, not the provider's default regional zoom.
  const mapQuery = `ll=37.530768%2C55.702936&z=16&mode=search&text=${address}`;
  return (
    <section id="map" className="section" aria-labelledby="mgu-map-heading">
      <div className="split split--even">
        <div className="stack">
          <h2 id="mgu-map-heading">Кампус на карте</h2>
          <address>119991, Москва, Ленинские горы, д. 1</address>
          <p>
            На карте показано Главное здание. Факультеты и приёмные комиссии
            располагаются в разных корпусах — перед поездкой уточните нужный
            адрес.
          </p>
          <ul className="plain-list">
            <li>
              <a
                className="out"
                href={`https://yandex.ru/maps/?text=${address}`}
                target="_blank"
                rel="noreferrer"
              >
                Построить маршрут
              </a>
            </li>
            <li>
              <a
                className="out"
                href="https://cpk.msu.ru/pk"
                target="_blank"
                rel="noreferrer"
              >
                Адреса всех комиссий
              </a>
            </li>
            <li>
              <a
                className="out"
                href="https://pk.math.msu.ru/informacziya/shema-proezda/"
                target="_blank"
                rel="noreferrer"
              >
                Как пройти в Главное здание
              </a>
            </li>
          </ul>
        </div>
        <div className="map">
          {loaded ? (
            <>
              <iframe
                className="map__frame"
                title="Карта Главного здания МГУ на Ленинских горах"
                src={`https://yandex.ru/map-widget/v1/?${mapQuery}`}
                loading="lazy"
                referrerPolicy="no-referrer"
              />
              <p className="src">
                <a
                  href={`https://yandex.ru/maps/?text=${address}`}
                  target="_blank"
                  rel="noreferrer"
                >
                  Если карта не загрузилась, открыть Яндекс Карты
                </a>
              </p>
            </>
          ) : (
            <div className="panel stack">
              <h3 className="panel__title">Главное здание МГУ</h3>
              <p>
                Интерактивная карта от Яндекса. Загружается только по нажатию:
                до этого Яндекс не получает сведений о посещении.
              </p>
              <p>
                <button
                  type="button"
                  className="btn"
                  onClick={() => setLoaded(true)}
                >
                  Загрузить карту
                </button>
              </p>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
