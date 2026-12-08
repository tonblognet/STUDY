import type { Metadata } from "next";
import Link from "next/link";
import { FilterForm } from "@/components/filter-form";
import { Icon } from "@/components/icon";
import { Pagination } from "@/components/pagination";
import { ResultRow } from "@/components/result-row";
import { SavedProgramActions } from "@/components/saved-program-actions";
import { directionGroups } from "@/lib/catalog/direction-groups";
import {
  parseSearchQuery,
  searchCatalog,
  searchHref,
} from "@/lib/catalog/search";
import { listingForms } from "@/lib/catalog/search-index";
import { getCatalog } from "@/lib/catalog/server";
import { counted, formatNumber } from "@/lib/ui/format";

export const metadata: Metadata = {
  title: "Программы и направления",
  description:
    "Поиск по программам вузов и колледжей России: уровень, форма обучения, город, направление, бюджет или платное. Проходные баллы, места и цены с годом и источником.",
};

const programForms = ["программа", "программы", "программ"] as const;

export default async function ProgramsPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const query = parseSearchQuery(await searchParams);
  const [result, catalog] = await Promise.all([
    searchCatalog(query),
    getCatalog(),
  ]);
  const programIds = new Map(
    catalog.programs.map((program) => [`p:${program.slug}`, program.id]),
  );
  const q = result.query;
  const active = [
    q.form,
    q.city,
    q.group,
    q.funding,
    q.detailed ? "1" : "",
    q.university,
  ].filter(Boolean).length;
  const anyLevel = result.levels.reduce((sum, level) => sum + level.count, 0);
  const cityOptions =
    q.city && !result.cities.some(([city]) => city === q.city)
      ? [[q.city, 0] as [string, number], ...result.cities]
      : result.cities;

  return (
    <div className="shell">
      <header className="page-head">
        <h1>Программы и направления</h1>
        <p className="page-head__lead">
          {counted(result.total, programForms)} и направлений вузов и колледжей.
          Баллы, места и цены показаны там, где вуз их опубликовал.
        </p>
      </header>

      <FilterForm
        active={active}
        resetHref={searchHref(q, {
          form: "",
          city: "",
          group: "",
          funding: "",
          detailed: false,
          university: "",
          page: 1,
        })}
        search={
          <div className="stack">
            <div className="search" role="search">
              <input
                className="search__input"
                type="search"
                name="q"
                defaultValue={q.q}
                maxLength={120}
                placeholder="Название, код направления или вуз"
                aria-label="Название программы, код направления или вуз"
                autoComplete="off"
                enterKeyHint="search"
              />
              <button className="search__go" type="submit">
                <Icon name="search" />
                <span className="only-wide">Найти</span>
                <span className="sr only-narrow">Найти</span>
              </button>
            </div>
            <input type="hidden" name="level" value={q.level} />
            {q.university && (
              <input type="hidden" name="university" value={q.university} />
            )}
            <nav aria-label="Уровень образования">
              <ul className="chips chips--scroll">
                <li>
                  <Link
                    className="chip"
                    href={searchHref(q, { level: "", page: 1 })}
                    aria-current={q.level === "" ? "true" : undefined}
                    scroll={false}
                  >
                    Все уровни
                    <span className="chip__count">
                      {formatNumber(anyLevel)}
                    </span>
                  </Link>
                </li>
                {result.levels
                  .filter((level) => level.count > 0 || level.key === q.level)
                  .map((level) => (
                    <li key={level.key}>
                      <Link
                        className="chip"
                        href={searchHref(q, { level: level.key, page: 1 })}
                        aria-current={
                          q.level === level.key ? "true" : undefined
                        }
                        scroll={false}
                      >
                        {level.label}
                        <span className="chip__count">
                          {formatNumber(level.count)}
                        </span>
                      </Link>
                    </li>
                  ))}
              </ul>
            </nav>
          </div>
        }
        results={
          <section aria-label="Результаты поиска">
            <div className="result-bar">
              <p className="result-bar__count" role="status">
                {result.matched > 0
                  ? `Найдено: ${formatNumber(result.matched)}`
                  : "Ничего не найдено"}
              </p>
              {result.matched > 0 && (
                <p className="src">
                  <span className="mark mark--budget">Зелёным</span> отмечен
                  бюджет, <span className="mark mark--paid">сиреневым</span> —
                  платное
                </p>
              )}
            </div>
            {result.university && (
              <p className="cluster">
                <Link
                  className="chip chip--on chip--remove"
                  href={searchHref(q, { university: "", page: 1 })}
                  aria-label={`Убрать фильтр по вузу: ${result.university.name}`}
                >
                  {result.university.name}
                </Link>
              </p>
            )}
            {result.rows.length > 0 ? (
              <ol className="ledger" start={(q.page - 1) * 20 + 1}>
                {result.rows.map((row) => (
                  <ResultRow
                    key={row.id}
                    row={row}
                    showUniversity={!result.university}
                    actions={
                      programIds.has(row.id) ? (
                        <SavedProgramActions
                          id={programIds.get(row.id)!}
                          compact
                        />
                      ) : undefined
                    }
                  />
                ))}
              </ol>
            ) : (
              <div className="state">
                <h2 className="state__title">Подходящих программ не найдено</h2>
                <p className="state__text">
                  Проверьте написание или уберите часть фильтров. Данные о
                  бюджете и платном есть не у всех программ: без этого фильтра
                  результатов больше.
                </p>
                <div className="cluster">
                  <Link className="btn btn--small" href="/programs">
                    Сбросить поиск
                  </Link>
                  {q.q && (
                    <Link
                      className="btn btn--quiet btn--small"
                      href={`/universities?q=${encodeURIComponent(q.q)}`}
                    >
                      Искать среди вузов
                    </Link>
                  )}
                </div>
              </div>
            )}
            <Pagination
              page={q.page}
              pages={result.pages}
              href={(page) => searchHref(q, { page })}
            />
          </section>
        }
      >
        <div className="field">
          <label className="field__label" htmlFor="filter-form">
            Форма обучения
          </label>
          <select
            className="select"
            id="filter-form"
            name="form"
            defaultValue={q.form}
            key={`form:${q.form}`}
          >
            <option value="">Любая</option>
            {listingForms.map((form) => (
              <option key={form.key} value={form.key}>
                {form.label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="filter-city">
            Город
          </label>
          <select
            className="select"
            id="filter-city"
            name="city"
            defaultValue={q.city}
            key={`city:${q.city}`}
          >
            <option value="">Все города</option>
            {cityOptions.map(([city, count]) => (
              <option key={city} value={city}>
                {city} — {formatNumber(count)}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="filter-group">
            Направление
          </label>
          <select
            className="select"
            id="filter-group"
            name="group"
            defaultValue={q.group}
            key={`group:${q.group}`}
          >
            <option value="">Все направления</option>
            {result.groups.map(([group, count]) => (
              <option key={group} value={group}>
                {group} {directionGroups[group]} — {formatNumber(count)}
              </option>
            ))}
          </select>
          <p className="field__hint">
            Группа по первым двум цифрам кода. Точное название ищите строкой
            поиска.
          </p>
        </div>
        <fieldset className="filters__group">
          <legend className="filters__legend">Бюджет или платное</legend>
          <label className="check">
            <input
              type="radio"
              name="funding"
              value=""
              defaultChecked={q.funding === ""}
              key={`funding-any:${q.funding}`}
            />
            Не важно
          </label>
          <label className="check">
            <input
              type="radio"
              name="funding"
              value="budget"
              defaultChecked={q.funding === "budget"}
              key={`funding-budget:${q.funding}`}
            />
            Есть данные о бюджете
            <span className="check__count">
              {formatNumber(result.funding.budget)}
            </span>
          </label>
          <label className="check">
            <input
              type="radio"
              name="funding"
              value="paid"
              defaultChecked={q.funding === "paid"}
              key={`funding-paid:${q.funding}`}
            />
            Есть данные о платном
            <span className="check__count">
              {formatNumber(result.funding.paid)}
            </span>
          </label>
        </fieldset>
        <label className="check">
          <input
            type="checkbox"
            name="detailed"
            value="1"
            defaultChecked={q.detailed}
            key={`detailed:${q.detailed}`}
          />
          Только с проверенными условиями приёма
          <span className="check__count">{formatNumber(result.detailed)}</span>
        </label>
      </FilterForm>
    </div>
  );
}
