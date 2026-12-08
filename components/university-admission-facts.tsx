"use client";

import { useMemo, useState } from "react";
import {
  groupAdmissionFacts,
  type AdmissionFact,
  type AdmissionFactGroup,
} from "@/lib/admissions/facts";
import { formatNumber, sourceHost } from "@/lib/ui/format";

const PAGE_SIZE = 12;

const kindLabel: Record<AdmissionFact["kind"], string> = {
  passing_score: "Проходной балл",
  minimum_to_apply: "Минимум для подачи",
  places: "Места",
  tuition: "Стоимость",
};

function basis(fact: AdmissionFact): string {
  const funding =
    fact.funding === "budget"
      ? "бюджет"
      : fact.funding === "paid"
        ? "договор"
        : "основа не указана";
  return [funding, fact.competition, fact.stage].filter(Boolean).join(", ");
}

function value(fact: AdmissionFact): string {
  if (fact.unit === "rub")
    return `${formatNumber(fact.value)} ₽${fact.period === "year" ? " в год" : fact.period === "semester" ? " за семестр" : ""}`;
  return formatNumber(fact.value);
}

/** Latest budget and paid passing scores of a group, each with its own year. */
function Headline({ group }: { group: AdmissionFactGroup }) {
  const latest = (funding: "budget" | "paid") =>
    group.facts.find(
      (fact) => fact.kind === "passing_score" && fact.funding === funding,
    );
  const budget = latest("budget");
  const paid = latest("paid");
  if (!budget && !paid) return null;
  return (
    <span className="ledger__nums">
      {budget && (
        <span className="ledger__num">
          <b className="mark mark--budget">{formatNumber(budget.value)}</b>
          бюджет, {budget.year}
        </span>
      )}
      {paid && (
        <span className="ledger__num">
          <b className="mark mark--paid">{formatNumber(paid.value)}</b>
          договор, {paid.year}
        </span>
      )}
    </span>
  );
}

export function UniversityAdmissionFacts({
  facts,
  title = "Результаты приёма, места и стоимость",
  intro,
  initialQuery = "",
}: {
  facts: AdmissionFact[];
  title?: string;
  intro?: string;
  /** Код направления из поиска: раздел открывается уже отфильтрованным. */
  initialQuery?: string;
}) {
  const groups = useMemo(() => groupAdmissionFacts(facts), [facts]);
  const [query, setQuery] = useState(initialQuery);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const term = query.trim().toLocaleLowerCase("ru").replaceAll("ё", "е");
  const matched = term
    ? groups.filter((group) =>
        `${group.code ?? ""} ${group.label} ${group.form ?? ""}`
          .toLocaleLowerCase("ru")
          .replaceAll("ё", "е")
          .includes(term),
      )
    : groups;
  // A code from the search that this university did not publish results for
  // must not hide the whole section.
  const filtered =
    matched.length === 0 && query === initialQuery ? groups : matched;
  return (
    <section
      id="admission-results"
      className="section"
      aria-labelledby="admission-results-heading"
    >
      <div className="section__head">
        <div>
          <h2 id="admission-results-heading">
            {title}
            <span className="section__count">{groups.length}</span>
          </h2>
          <p className="section__lead">
            {intro ??
              "Числа, опубликованные вузом: проходные баллы, места и цены. Бюджет и договор показаны раздельно, у каждого значения — год, этап и источник, если вуз их указал. Проходной балл прошлых лет — это исторический результат, а не гарантия поступления; группы с одним кодом не объединяются."}
          </p>
        </div>
      </div>
      {groups.length > 6 && (
        <div className="tools tools--inline">
          <div className="field">
            <label className="field__label" htmlFor="facts-query">
              Поиск по направлениям
            </label>
            <input
              className="input"
              id="facts-query"
              type="search"
              maxLength={200}
              value={query}
              placeholder="Код или название"
              onChange={(event) => {
                setQuery(event.target.value);
                setLimit(PAGE_SIZE);
              }}
            />
          </div>
          <p role="status" className="result-bar__count">
            Найдено групп: {filtered.length} из {groups.length}
          </p>
        </div>
      )}
      {filtered.slice(0, limit).map((group) => (
        <details key={group.key} className="fold">
          <summary className="fold__head">
            <span className="stack stack--tight">
              <span>
                {group.code && <b>{group.code}</b>} {group.label}
              </span>
              {(group.form || group.campus) && (
                <span className="fold__aside">
                  {[group.form, group.campus].filter(Boolean).join(", ")}
                </span>
              )}
              <Headline group={group} />
            </span>
          </summary>
          <div className="fold__body tbl-wrap">
            <table className="tbl">
              <thead>
                <tr>
                  <th scope="col">Год</th>
                  <th scope="col">Показатель</th>
                  <th scope="col" className="num">
                    Значение
                  </th>
                  <th scope="col">Источник</th>
                </tr>
              </thead>
              <tbody>
                {group.facts.map((fact) => (
                  <tr key={fact.id}>
                    <td>{fact.year}</td>
                    <td>
                      {kindLabel[fact.kind]}
                      <small>{basis(fact)}</small>
                    </td>
                    <td className="num">
                      <strong>
                        <span
                          className={
                            fact.funding === "budget"
                              ? "mark mark--budget"
                              : fact.funding === "paid"
                                ? "mark mark--paid"
                                : undefined
                          }
                        >
                          {value(fact)}
                        </span>
                      </strong>
                    </td>
                    <td>
                      <a
                        href={fact.source.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {sourceHost(fact.source.url) ?? "документ"}
                      </a>
                      {fact.source.section && (
                        <small>{fact.source.section}</small>
                      )}
                      {fact.note && <small>{fact.note}</small>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      ))}
      {filtered.length === 0 && (
        <div className="state">
          <h3 className="state__title">Такой группы нет</h3>
          <p className="state__text">
            Попробуйте код направления или часть названия.
          </p>
        </div>
      )}
      {filtered.length > limit && (
        <p className="more">
          <button
            type="button"
            className="btn btn--quiet"
            onClick={() => setLimit((current) => current + 24)}
          >
            Показать ещё
          </button>
        </p>
      )}
    </section>
  );
}
