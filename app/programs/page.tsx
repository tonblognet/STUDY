import type { Metadata } from "next";
import Link from "next/link";
import { Assistant } from "@/components/assistant";
import { CampusPreview } from "@/components/campus-preview";
import { SearchBookmark, UniversityBookmark } from "@/components/bookmarks";
import { CatalogInput, LocationInput } from "@/components/catalog-input";
import { FilterForm } from "@/components/filter-form";
import { Hint } from "@/components/hint";
import { Icon } from "@/components/icon";
import { EmptyState } from "@/components/page-state";
import { Pagination } from "@/components/pagination";
import { ResultRow } from "@/components/result-row";
import { SavedProgramActions } from "@/components/saved-program-actions";
import { UniversityLogo } from "@/components/university-logo";
import { directionGroups } from "@/lib/catalog/direction-groups";
import {
  parseSearchQuery,
  searchCatalog,
  searchHref,
} from "@/lib/catalog/search";
import { listingForms } from "@/lib/catalog/search-index";
import { getCatalog } from "@/lib/catalog/server";
import { formatNumber } from "@/lib/ui/format";

export const metadata: Metadata = {
  title: "Программы",
  description:
    "Поиск по программам вузов и колледжей России: уровень, форма обучения, город, направление, бюджет или платное. Проходные баллы, места и цены с годом и источником.",
};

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
  const grouped = q.view === "universities";
  const schools = new Map(
    catalog.universities.map((school) => [school.slug, school]),
  );
  const active = [
    q.year,
    q.form,
    q.city,
    q.region,
    q.group,
    q.funding,
    q.detailed ? "1" : "",
    q.university,
  ].filter(Boolean).length;
  const anyLevel = result.levels.reduce((sum, level) => sum + level.count, 0);

  return (
    <div className="shell">
      <header className="page-head">
        <h1>Программы</h1>
      </header>
      {/* Keep existing bookmarks to the conversation working. */}
      <div id="max">
        <Assistant />
      </div>

      <FilterForm
        active={active}
        resetHref={searchHref(q, {
          year: "",
          form: "",
          city: "",
          region: "",
          group: "",
          funding: "",
          detailed: false,
          university: "",
          page: 1,
        })}
        search={
          <div className="stack">
            <div
              className="discovery-row"
              role="search"
              aria-label="Поиск программ"
            >
              <div className="search">
                <CatalogInput
                  defaultValue={q.q}
                  placeholder="Направление, код или вуз"
                  label="Название программы, код направления или вуз"
                />
                <button className="search__go" type="submit">
                  <Icon name="search" />
                  <span className="only-wide">Найти</span>
                  <span className="sr only-narrow">Найти</span>
                </button>
              </div>
              <LocationInput
                city={q.city}
                region={q.region}
                cities={result.cities.map(([city]) => city)}
                regions={result.regions.map(([region]) => region)}
              />
            </div>
            {grouped && <input type="hidden" name="view" value={q.view} />}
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
            {!q.university && (
              <nav className="discovery-tabs" aria-label="Вид результатов">
                <Link
                  href={searchHref(q, { view: "", page: 1 })}
                  aria-current={grouped ? undefined : "page"}
                  scroll={false}
                >
                  Программы
                </Link>
                <Link
                  href={searchHref(q, { view: "universities", page: 1 })}
                  aria-current={grouped ? "page" : undefined}
                  scroll={false}
                >
                  Вузы
                </Link>
              </nav>
            )}
            <div className="result-bar">
              <p className="result-bar__count" role="status">
                {result.matched > 0
                  ? `Найдено: ${formatNumber(result.matched)}`
                  : "Ничего не найдено"}
              </p>
              <SearchBookmark href={searchHref(q)} />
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
            {grouped && result.rows.length > 0 ? (
              <ul className="ledger">
                {result.rows.map((row) => {
                  const u = schools.get(row.universitySlug)!;
                  return (
                    <li className="ledger__row ledger__row--logo" key={u.slug}>
                      <div className="ledger__logo">
                        <UniversityLogo
                          university={{
                            shortName: u.shortName,
                            logoUrl: u.logoUrl,
                            logoBackground: u.logoBackground,
                          }}
                        />
                      </div>
                      <div className="stack stack--tight">
                        <h2 className="ledger__title">
                          <Link
                            prefetch={false}
                            href={`/universities/${u.slug}`}
                          >
                            {u.name}
                          </Link>
                        </h2>
                        <p className="ledger__meta">
                          {u.shortName !== u.name && <b>{u.shortName}</b>}
                          <span className="iconed">
                            <Icon name="pin" />
                            {row.city}
                          </span>
                        </p>
                        <Link href={row.href} prefetch={false}>
                          {row.title}
                        </Link>
                      </div>
                      <div className="stack stack--tight">
                        <CampusPreview slug={u.slug} />
                        <Link
                          href={searchHref(q, {
                            university: u.slug,
                            view: "",
                            page: 1,
                          })}
                          prefetch={false}
                        >
                          Программы (
                          {formatNumber(result.universityCounts.get(u.slug)!)})
                        </Link>
                        <UniversityBookmark slug={u.slug} title={u.shortName} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            ) : result.rows.length > 0 ? (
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
              <EmptyState
                title="Подходящих программ не найдено"
                actions={
                  <>
                    <Link className="btn btn--small" href="/programs">
                      Сбросить
                    </Link>
                    {q.year && (
                      <Link
                        className="btn btn--quiet btn--small"
                        href={searchHref(q, {
                          year: "",
                          detailed: false,
                          page: 1,
                        })}
                      >
                        Все годы
                      </Link>
                    )}
                    {q.level === "college" && (
                      <Link
                        className="btn btn--quiet btn--small"
                        href={"/colleges" + (q.year ? "?year=" + q.year : "")}
                      >
                        Колледжи {q.year}
                      </Link>
                    )}
                    {q.q && (
                      <Link
                        className="btn btn--quiet btn--small"
                        href={`/universities?q=${encodeURIComponent(q.q)}`}
                      >
                        Искать среди вузов
                      </Link>
                    )}
                  </>
                }
              />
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
          <label className="field__label" htmlFor="filter-year">
            Год приёма
          </label>
          <select
            className="select"
            name="year"
            id="filter-year"
            key={"year:" + q.year}
            defaultValue={q.year}
          >
            <option value="">Весь каталог</option>
            <option>2027</option>
            <option>2026</option>
          </select>
        </div>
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
          <span className="with-hint">
            <label className="field__label" htmlFor="filter-group">
              Направление
            </label>
            <Hint label="Что такое направление">
              Группа по первым двум цифрам кода. Введи точное название в строку
              поиска.
            </Hint>
          </span>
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
        </div>
        <fieldset className="filters__group">
          <legend className="filters__legend with-hint">
            Бюджет или платное
            <Hint label="Как работает фильтр">
              Останутся программы, у которых вуз опубликовал места, баллы или
              цену. У остальных эти сведения неизвестны.
            </Hint>
          </legend>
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
            Бюджет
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
            Платное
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
          С условиями приёма
          <span className="check__count">{formatNumber(result.detailed)}</span>
        </label>
      </FilterForm>
    </div>
  );
}
