"use client";

import { useState } from "react";
import { formatNumber } from "@/lib/ui/format";

type ArchiveStatus =
  | "verified"
  | "unknown"
  | "not_applicable"
  | "pending_review";

type ArchiveScore = {
  value: number | null;
  status: ArchiveStatus;
  raw?: string;
  rawPublishedValue?: number;
  maximum?: number | null;
  noteRu: string;
};

export type HseScoreArchiveRecord = {
  id: string;
  title: string;
  code: string | null;
  codes?: string[];
  campus: string;
  year: number;
  level?: "Бакалавриат и специалитет" | "Магистратура";
  programUrls: string[];
  budget: ArchiveScore;
  paid: ArchiveScore;
  source: string;
  scopeNoteRu: string;
  identityNoteRu?: string;
  pageOneBased?: number;
};

export type ArchiveData = {
  records: HseScoreArchiveRecord[];
  sources: Record<string, { url: string }>;
  knownConflicts: {
    title: string;
    code: string;
    year: number;
    facultyUnassigned?: number;
    noteRu: string;
    sourceUrls: string[];
  }[];
};

const PAGE_SIZE = 12;
const STATUS_LABELS: Record<ArchiveStatus, string> = {
  verified: "Опубликовано",
  unknown: "Не опубликован",
  not_applicable: "Без числового проходного",
  pending_review: "Требует сверки",
};

function normalize(value: string) {
  return value.toLocaleLowerCase("ru").replaceAll("ё", "е").trim();
}

function FundingScore({
  label,
  tone,
  score,
}: {
  label: string;
  tone: "budget" | "paid";
  score: ArchiveScore;
}) {
  const verified = score.status === "verified" && score.value !== null;
  const raw = score.raw ?? score.rawPublishedValue?.toString();
  // Непубликованный балл не выводится; «без числового проходного» — сведение.
  if (!verified && score.status === "unknown" && !score.noteRu) return null;
  return (
    <div className="stack stack--tight">
      <dt className="sr">{label}</dt>
      <dd className="ledger__num">
        {verified ? (
          <>
            <b className={`mark mark--${tone}`}>{score.value}</b>
            {score.maximum ? `из ${score.maximum}, ` : ""}
            {label.toLocaleLowerCase("ru")}
          </>
        ) : (
          <>
            {label}: {STATUS_LABELS[score.status].toLocaleLowerCase("ru")}
          </>
        )}
      </dd>
      {raw && raw !== score.value?.toString() && (
        <dd className="ledger__note">В источнике «{raw}».</dd>
      )}
      {score.noteRu && <dd className="ledger__note">{score.noteRu}</dd>}
    </div>
  );
}

export function HseScoreArchive({
  data: archive,
  rows = archive.records,
}: {
  data: ArchiveData;
  rows?: readonly HseScoreArchiveRecord[];
}) {
  const [query, setQuery] = useState("");
  const [campus, setCampus] = useState("all");
  const [year, setYear] = useState("all");
  const [level, setLevel] = useState("all");
  const [limit, setLimit] = useState(PAGE_SIZE);
  const campuses = [...new Set(rows.map((row) => row.campus))].sort((a, b) =>
    a.localeCompare(b, "ru"),
  );
  const years = [...new Set(rows.map((row) => row.year))].sort((a, b) => b - a);
  const levels = [
    ...new Set(rows.map((row) => row.level ?? "Бакалавриат и специалитет")),
  ];
  const term = normalize(query);
  const filtered = rows
    .filter(
      (row) =>
        (campus === "all" || row.campus === campus) &&
        (year === "all" || row.year.toString() === year) &&
        (level === "all" ||
          (row.level ?? "Бакалавриат и специалитет") === level) &&
        normalize(
          `${row.title} ${row.code ?? ""} ${(row.codes ?? []).join(" ")}`,
        ).includes(term),
    )
    .sort(
      (a, b) =>
        b.year - a.year ||
        a.campus.localeCompare(b.campus, "ru") ||
        a.title.localeCompare(b.title, "ru") ||
        (a.code ?? "").localeCompare(b.code ?? ""),
    );

  return (
    <section
      id="archive"
      className="section"
      aria-labelledby="hse-score-heading"
    >
      <div className="section__head">
        <div>
          <h2 id="hse-score-heading">
            Архив проходных баллов ВШЭ
            <span className="section__count">{formatNumber(rows.length)}</span>
          </h2>
          <p className="section__lead">
            Доступные официальные итоги приёма по годам. Выберите кампус и год,
            чтобы увидеть бюджетный и платный результаты с областью конкурса.
            Шкала баллов сохранена по источнику каждого года.
          </p>
        </div>
      </div>
      <div className="tools">
        <div className="tools__grid">
          <div className="field">
            <label className="field__label" htmlFor="hse-score-query">
              Поиск по программам
            </label>
            <input
              className="input"
              id="hse-score-query"
              type="search"
              maxLength={200}
              placeholder="Название или код направления"
              value={query}
              onChange={(event) => {
                setQuery(event.target.value);
                setLimit(PAGE_SIZE);
              }}
            />
          </div>
          <div className="field">
            <label className="field__label" htmlFor="hse-score-campus">
              Кампус
            </label>
            <select
              className="select"
              id="hse-score-campus"
              aria-label="Кампус архива ВШЭ"
              value={campus}
              onChange={(event) => {
                setCampus(event.target.value);
                setLimit(PAGE_SIZE);
              }}
            >
              <option value="all">Все кампусы</option>
              {campuses.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="hse-score-year">
              Год приёма
            </label>
            <select
              className="select"
              id="hse-score-year"
              aria-label="Год приёма в архиве ВШЭ"
              value={year}
              onChange={(event) => {
                setYear(event.target.value);
                setLimit(PAGE_SIZE);
              }}
            >
              <option value="all">Все годы</option>
              {years.map((item) => (
                <option key={item} value={item}>
                  {item}
                </option>
              ))}
            </select>
          </div>
          <div className="field">
            <label className="field__label" htmlFor="hse-score-level">
              Уровень образования
            </label>
            <select
              className="select"
              id="hse-score-level"
              aria-label="Уровень образования в архиве ВШЭ"
              value={level}
              onChange={(event) => {
                setLevel(event.target.value);
                setLimit(PAGE_SIZE);
              }}
            >
              <option value="all">Все уровни</option>
              {levels.map((item) => (
                <option key={item}>{item}</option>
              ))}
            </select>
          </div>
        </div>
      </div>
      <p className="result-bar__count" role="status" aria-live="polite">
        Найдено конкурсов {filtered.length} из {rows.length}
      </p>
      {filtered.length > 0 && (
        <ol className="ledger">
          {filtered.slice(0, limit).map((row) => {
            const codes = row.codes?.length ? row.codes : [row.code];
            const conflicts = archive.knownConflicts.filter(
              (conflict) =>
                row.campus === "Москва" &&
                row.level !== "Магистратура" &&
                row.year === conflict.year &&
                row.title.startsWith(conflict.title) &&
                (codes.includes(conflict.code) ||
                  conflict.facultyUnassigned !== undefined),
            );
            return (
              <li key={row.id} className="ledger__row">
                <div className="stack stack--tight">
                  <h3 className="ledger__title">{row.title}</h3>
                  <p className="ledger__meta">
                    <b>{row.year}</b>
                    <span>{row.campus}</span>
                    <span>{row.level ?? "Бакалавриат и специалитет"}</span>
                    {codes.some(Boolean) && (
                      <span>{codes.filter(Boolean).join(" / ")}</span>
                    )}
                  </p>
                  {row.scopeNoteRu && (
                    <p className="ledger__note">{row.scopeNoteRu}</p>
                  )}
                  {row.identityNoteRu && (
                    <p className="ledger__note">{row.identityNoteRu}</p>
                  )}
                  {conflicts.map((conflict) => (
                    <details
                      className="fold"
                      key={`${conflict.code}-${conflict.year}`}
                    >
                      <summary className="fold__head">
                        Расхождение официальных источников
                      </summary>
                      <div className="fold__body stack stack--tight">
                        <p className="ledger__note">{conflict.noteRu}</p>
                        <a
                          className="out"
                          href={conflict.sourceUrls[1]}
                          target="_blank"
                          rel="noreferrer"
                        >
                          Диаграмма факультета
                        </a>
                      </div>
                    </details>
                  ))}
                </div>
                <div className="stack stack--tight">
                  <dl className="stack stack--tight">
                    <FundingScore label="Бюджет" tone="budget" score={row.budget} />
                    <FundingScore
                      label="Платное обучение"
                      tone="paid"
                      score={row.paid}
                    />
                  </dl>
                  <p className="ledger__side">
                    <a
                      className="out"
                      href={archive.sources[row.source].url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Официальная сводка
                    </a>
                    {row.programUrls[0] && (
                      <a
                        className="out"
                        href={row.programUrls[0]}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Страница программы
                      </a>
                    )}
                    {row.pageOneBased && (
                      <span className="src">Страница {row.pageOneBased}</span>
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
          <p className="state__text">
            Измените название, код, кампус или год.
          </p>
        </div>
      )}
      {filtered.length > limit && (
        <p className="more">
          <button
            type="button"
            className="btn btn--quiet"
            onClick={() => setLimit((current) => current + PAGE_SIZE)}
          >
            Показать ещё {Math.min(PAGE_SIZE, filtered.length - limit)}{" "}
            конкурсов
          </button>
        </p>
      )}
    </section>
  );
}
