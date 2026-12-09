import type { Metadata } from "next";
import Link from "next/link";
import { FilterForm } from "@/components/filter-form";
import { Hint } from "@/components/hint";
import { Icon } from "@/components/icon";
import { EmptyState } from "@/components/page-state";
import { Pagination } from "@/components/pagination";
import { UniversityLogo } from "@/components/university-logo";
import { getCatalog } from "@/lib/catalog/server";
import { universityCatalogEntries } from "@/lib/catalog/university-list";
import { formatNumber } from "@/lib/ui/format";
import {
  parseUniversityQuery,
  searchUniversities,
  universityHref,
  type UniversityContent,
} from "@/lib/university-catalog-filters";

export const metadata: Metadata = {
  title: "Вузы",
  description:
    "Вузы и филиалы России по городам: программы, результаты приёма, направления, контакты. У каждого сведения указан источник.",
};

const contentLabels: Array<[UniversityContent, string]> = [
  ["programs", "Условия приёма"],
  ["results", "Баллы и цены"],
  ["listings", "Направления"],
  ["faculties", "Факультеты"],
  ["contacts", "Контакты"],
];

export default async function UniversitiesPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const catalog = await getCatalog();
  const result = searchUniversities(
    universityCatalogEntries(catalog),
    parseUniversityQuery(await searchParams),
  );
  const q = result.query;
  const active = [q.city, q.ownership, q.has, q.sort].filter(Boolean).length;
  const cityOptions =
    q.city && !result.cities.some(([city]) => city === q.city)
      ? [[q.city, 0] as [string, number], ...result.cities]
      : result.cities;

  return (
    <div className="shell">
      <header className="page-head">
        <div className="with-hint">
          <h1>Вузы</h1>
          <Hint label="Откуда список">
            Список составлен по мониторингу Минобрнауки 2025 года и сайтам
            вузов. Первыми идут вузы, о которых известно больше.
          </Hint>
        </div>
      </header>

      <FilterForm
        active={active}
        resetHref={universityHref(q, {
          city: "",
          ownership: "",
          has: "",
          sort: "",
          page: 1,
        })}
        search={
          <div className="search" role="search">
            <input
              className="search__input"
              type="search"
              name="q"
              defaultValue={q.q}
              maxLength={120}
              placeholder="Название, город или адрес"
              aria-label="Найти вуз: название, город или адрес"
              autoComplete="off"
              enterKeyHint="search"
            />
            <button className="search__go" type="submit">
              <Icon name="search" />
              <span className="only-wide">Найти</span>
              <span className="sr only-narrow">Найти</span>
            </button>
          </div>
        }
        results={
          <section aria-label="Вузы и филиалы">
            <div className="result-bar">
              <p className="result-bar__count" role="status">
                {result.matched > 0
                  ? `Найдено: ${formatNumber(result.matched)}`
                  : "Ничего не найдено"}
              </p>
            </div>
            {result.rows.length > 0 ? (
              <ul className="ledger">
                {result.rows.map((u) => (
                  <li className="ledger__row ledger__row--logo" key={u.id}>
                    <div className="ledger__logo">
                      <UniversityLogo
                        university={{ ...u, shortName: u.shortName ?? u.name }}
                      />
                    </div>
                    <div className="stack stack--tight">
                      <h2 className="ledger__title">
                        <Link prefetch={false} href={`/universities/${u.slug}`}>
                          {u.name}
                        </Link>
                      </h2>
                      <p className="ledger__meta">
                        {u.shortName && <b>{u.shortName}</b>}
                        <span className="iconed">
                          <Icon name="pin" />
                          {u.city}
                        </span>
                        {u.directory?.kind === "branch" && <span>филиал</span>}
                        {u.directory?.ownership === "private" && (
                          <span>негосударственный</span>
                        )}
                        {u.militaryCenter === true && (
                          <span>есть военный учебный центр</span>
                        )}
                      </p>
                    </div>
                    <div className="stack stack--tight">
                      <p className="ledger__nums">
                        {u.catalogProgramCount > 0 && (
                          <span className="ledger__num">
                            <b className="mark">
                              {formatNumber(u.catalogProgramCount)}
                            </b>
                            программ
                          </span>
                        )}
                        {u.offeringCount > 0 && (
                          <span className="ledger__num">
                            <b>{formatNumber(u.offeringCount)}</b>направлений
                          </span>
                        )}
                      </p>
                      <p className="ledger__side">
                        {u.factCount > 0 && (
                          <span className="tag tag--budget">баллы и цены</span>
                        )}
                        {u.campaignCount > 0 && u.catalogProgramCount === 0 && (
                          <span className="tag tag--budget">приём 2026</span>
                        )}
                        {u.facultyCount > 0 && (
                          <span className="tag">
                            факультетов: {formatNumber(u.facultyCount)}
                          </span>
                        )}
                      </p>
                    </div>
                  </li>
                ))}
              </ul>
            ) : (
              <EmptyState
                title="Вуз не найден"
                actions={
                  <>
                    <Link className="btn btn--small" href="/universities">
                      Сбросить
                    </Link>
                    {q.q && (
                      <Link
                        className="btn btn--quiet btn--small"
                        href={`/colleges?q=${encodeURIComponent(q.q)}`}
                      >
                        Искать среди колледжей
                      </Link>
                    )}
                  </>
                }
              />
            )}
            <Pagination
              page={q.page}
              pages={result.pages}
              href={(page) => universityHref(q, { page })}
            />
          </section>
        }
      >
        <div className="field">
          <label className="field__label" htmlFor="university-city">
            Город
          </label>
          <select
            className="select"
            id="university-city"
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
          <label className="field__label" htmlFor="university-ownership">
            Тип вуза
          </label>
          <select
            className="select"
            id="university-ownership"
            name="ownership"
            defaultValue={q.ownership}
            key={`ownership:${q.ownership}`}
          >
            <option value="">Любой</option>
            <option value="state">Государственные</option>
            <option value="private">Негосударственные</option>
          </select>
        </div>
        <fieldset className="filters__group">
          <legend className="filters__legend">В карточке есть</legend>
          <label className="check">
            <input
              type="radio"
              name="has"
              value=""
              defaultChecked={q.has === ""}
              key={`has-any:${q.has}`}
            />
            Не важно
          </label>
          {contentLabels.map(([key, label]) => (
            <label className="check" key={key}>
              <input
                type="radio"
                name="has"
                value={key}
                defaultChecked={q.has === key}
                key={`has-${key}:${q.has}`}
              />
              {label}
              <span className="check__count">
                {formatNumber(result.has[key])}
              </span>
            </label>
          ))}
        </fieldset>
        <div className="field">
          <label className="field__label" htmlFor="university-sort">
            Порядок
          </label>
          <select
            className="select"
            id="university-sort"
            name="sort"
            defaultValue={q.sort}
            key={`sort:${q.sort}`}
          >
            <option value="">Сначала с данными</option>
            <option value="name">По алфавиту</option>
          </select>
        </div>
      </FilterForm>
    </div>
  );
}
