import type { Metadata } from "next";
import Link from "next/link";
import { SearchBookmark } from "@/components/bookmarks";
import { CatalogInput, LocationInput } from "@/components/catalog-input";
import { FilterForm } from "@/components/filter-form";
import { Hint } from "@/components/hint";
import { Icon } from "@/components/icon";
import { EmptyState } from "@/components/page-state";
import { Pagination } from "@/components/pagination";
import {
  collegeCities,
  collegeRegions,
  historicalNotice,
  ownershipLabels,
  searchColleges,
} from "@/lib/colleges/directory";
import { collegeForms, collegePlanLink } from "@/lib/colleges/admissions";
import { getCollegeProfile } from "@/lib/colleges/profiles";
import { formatNumber } from "@/lib/ui/format";

export const metadata: Metadata = {
  title: "Колледжи",
  description:
    "Найди колледж или техникум по названию, региону, городу и форме собственности.",
};

type SearchParams = Record<string, string | string[] | undefined>;

export default async function CollegesPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const result = searchColleges(await searchParams);
  function href(page: number, reset = false) {
    const query = new URLSearchParams();
    if (result.query) query.set("q", result.query);
    if (!reset) {
      if (result.region) query.set("region", result.region);
      if (result.city) query.set("city", result.city);
      if (result.ownership) query.set("ownership", result.ownership);
      if (result.year) query.set("year", result.year);
      if (result.grade) query.set("grade", result.grade);
      if (result.filters.form) query.set("form", result.filters.form);
      if (result.filters.funding) query.set("funding", result.filters.funding);
      if (page > 1) query.set("page", String(page));
    }
    const suffix = query.toString();
    return suffix ? `/colleges?${suffix}` : "/colleges";
  }
  const active = [
    result.region,
    result.city,
    result.ownership,
    result.year,
    result.grade,
    result.filters.form,
    result.filters.funding,
  ].filter(Boolean).length;

  return (
    <div className="shell">
      <header className="page-head">
        <div className="with-hint">
          <h1>Колледжи</h1>
          <Hint label="Откуда список">{historicalNotice}</Hint>
        </div>
      </header>

      <FilterForm
        active={active}
        resetHref={href(1, true)}
        search={
          <div
            className="discovery-row"
            role="search"
            aria-label="Поиск колледжей"
          >
            <div className="search">
              <CatalogInput
                scope="colleges"
                defaultValue={result.query}
                placeholder="Колледж или код, например 07.02.01"
                label="Название или адрес колледжа, код специальности"
              />
              <button className="search__go" type="submit">
                <Icon name="search" />
                <span className="only-wide">Найти</span>
                <span className="sr only-narrow">Найти</span>
              </button>
            </div>
            <LocationInput
              city={result.city}
              region={result.region}
              cities={collegeCities("")}
              regions={collegeRegions}
            />
          </div>
        }
        results={
          <section aria-label="Колледжи">
            <div className="result-bar">
              <p className="result-bar__count" role="status">
                {result.total > 0
                  ? `Найдено: ${formatNumber(result.total)}`
                  : "Ничего не найдено"}
              </p>
              <SearchBookmark href={href(result.page)} />
            </div>
            {result.entries.length > 0 ? (
              <ul className="ledger">
                {result.entries.map((entry) => {
                  const profile = getCollegeProfile(entry.slug);
                  const city = result.city || entry.city;
                  return (
                    <li key={entry.slug} className="ledger__row">
                      <div className="stack stack--tight">
                        <h2 className="ledger__title">
                          <Link
                            href={collegePlanLink(
                              entry.slug,
                              result.year ? Number(result.year) : undefined,
                              city && city !== entry.city
                                ? { ...result.filters, city }
                                : result.filters,
                            )}
                            prefetch={false}
                          >
                            {entry.name}
                          </Link>
                        </h2>
                        <p className="ledger__meta">
                          {city && <b>{city}</b>}
                          <span>{entry.region}</span>
                          {entry.ownership === "private" && (
                            <span>частный</span>
                          )}
                        </p>
                        {entry.address && city === entry.city && (
                          <p className="ledger__sub">{entry.address}</p>
                        )}
                      </div>
                      <p className="ledger__side">
                        {profile && profile.programs.length > 0 && (
                          <span className="tag tag--main">
                            специальностей: {profile.programs.length}
                          </span>
                        )}
                        {entry.studentsAsPublished !== null && (
                          <span className="src">
                            студентов: {formatNumber(entry.studentsAsPublished)}
                          </span>
                        )}
                      </p>
                    </li>
                  );
                })}
              </ul>
            ) : (
              <EmptyState
                title="Колледжи не найдены"
                actions={
                  <Link className="btn btn--small" href="/colleges">
                    Сбросить
                  </Link>
                }
              />
            )}
            <Pagination
              page={result.page}
              pages={result.pages}
              label="Страницы колледжей"
              href={(page) => href(page)}
            />
          </section>
        }
      >
        <div className="field">
          <label className="field__label" htmlFor="college-year">
            Год приёма
          </label>
          <select
            className="select"
            name="year"
            id="college-year"
            key={"year:" + result.year}
            defaultValue={result.year}
          >
            <option value="">Любой</option>
            {result.years.map((year) => (
              <option key={year}>{year}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="college-grade">
            После какого класса
          </label>
          <select
            className="select"
            name="grade"
            id="college-grade"
            key={"grade:" + result.grade}
            defaultValue={result.grade}
          >
            <option value="">Любого</option>
            <option value="9">После 9 класса</option>
            <option value="11">После 11 класса</option>
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="college-form">
            Форма обучения
          </label>
          <select
            className="select"
            id="college-form"
            name="form"
            defaultValue={result.filters.form ?? ""}
            key={"form:" + result.filters.form}
          >
            <option value="">Любая</option>
            {Object.entries(collegeForms).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="college-funding">
            Места
          </label>
          <select
            className="select"
            id="college-funding"
            name="funding"
            defaultValue={result.filters.funding ?? ""}
            key={"funding:" + result.filters.funding}
          >
            <option value="">Любые</option>
            <option value="budget">Бюджетные</option>
            <option value="paid">Внебюджетные</option>
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="college-ownership">
            Форма собственности
          </label>
          <select
            className="select"
            id="college-ownership"
            name="ownership"
            defaultValue={result.ownership}
            key={`ownership:${result.ownership}`}
          >
            <option value="">Любая</option>
            <option value="public">{ownershipLabels.public}</option>
            <option value="private">{ownershipLabels.private}</option>
          </select>
        </div>
      </FilterForm>
    </div>
  );
}
