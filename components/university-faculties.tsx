"use client";

import { useState } from "react";
import {
  filterUniversityFaculties,
  type FacultyListItem,
} from "@/lib/university-faculties";
import { formatDate } from "@/lib/ui/format";

const PAGE_SIZE = 12;

export function UniversityFaculties({
  rows,
  title = "Факультеты и институты",
}: {
  rows: FacultyListItem[];
  title?: string;
}) {
  const [query, setQuery] = useState("");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const filtered = filterUniversityFaculties(rows, query);
  return (
    <section
      id="faculties"
      className="section"
      aria-labelledby="faculties-heading"
    >
      <div className="section__head">
        <div>
          <h2 id="faculties-heading">
            {title}
            <span className="section__count">{rows.length}</span>
          </h2>
          <p className="section__lead">
            Учебные подразделения по официальной структуре вуза: факультеты,
            институты, школы и кафедры. Список может быть неполным; наличие
            подразделения не подтверждает набор на конкретную программу.
          </p>
        </div>
      </div>
      {rows.length > PAGE_SIZE && (
        <div className="tools tools--inline">
          <div className="field">
            <label className="field__label" htmlFor="faculty-query">
              Поиск по факультетам и институтам
            </label>
            <input
              className="input"
              id="faculty-query"
              type="search"
              maxLength={200}
              value={query}
              placeholder="Название факультета, института или школы"
              onChange={(event) => {
                setQuery(event.target.value);
                setLimit(PAGE_SIZE);
              }}
            />
          </div>
          <p className="result-bar__count" role="status">
            Найдено подразделений: {filtered.length} из {rows.length}
          </p>
        </div>
      )}
      <ul className="columns-list">
        {filtered.slice(0, limit).map((faculty) => (
          <li key={faculty.name}>
            {faculty.url ? (
              <a
                className="out"
                href={faculty.url}
                target="_blank"
                rel="noreferrer"
              >
                {faculty.name}
              </a>
            ) : (
              <strong>{faculty.name}</strong>
            )}
            <p className="src">
              <a href={faculty.sourceUrl} target="_blank" rel="noreferrer">
                Официальный источник
              </a>
              , проверено {formatDate(faculty.checkedAt)}
            </p>
          </li>
        ))}
      </ul>
      {filtered.length === 0 && (
        <div className="state">
          <h3 className="state__title">Подразделение не найдено</h3>
          <p className="state__text">Попробуйте другое название.</p>
          <button
            type="button"
            className="btn btn--quiet btn--small"
            onClick={() => {
              setQuery("");
              setLimit(PAGE_SIZE);
            }}
          >
            Сбросить поиск подразделений
          </button>
        </div>
      )}
      {filtered.length > limit && (
        <p className="more">
          <button
            type="button"
            className="btn btn--quiet"
            onClick={() => setLimit(limit + PAGE_SIZE)}
          >
            Показать ещё {Math.min(PAGE_SIZE, filtered.length - limit)}{" "}
            подразделений
          </button>
        </p>
      )}
    </section>
  );
}
