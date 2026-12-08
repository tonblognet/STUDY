import type { Metadata } from "next";
import Link from "next/link";
import { FilterForm } from "@/components/filter-form";
import { Icon } from "@/components/icon";
import { EmptyState } from "@/components/page-state";
import { Pagination } from "@/components/pagination";
import {
  collegeEntries,
  collegeRegions,
  historicalNotice,
  ownershipLabels,
  searchColleges,
} from "@/lib/colleges/directory";
import { getCollegeProfile } from "@/lib/colleges/profiles";
import { counted, formatNumber } from "@/lib/ui/format";

export const metadata: Metadata = {
  title: "Колледжи России",
  description:
    "Найдите колледж или техникум по названию, региону, городу и форме собственности.",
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
      if (page > 1) query.set("page", String(page));
    }
    const suffix = query.toString();
    return suffix ? `/colleges?${suffix}` : "/colleges";
  }
  const active = [result.region, result.city, result.ownership].filter(
    Boolean,
  ).length;

  return (
    <div className="shell">
      <header className="page-head">
        <h1>Колледжи России</h1>
        <p className="page-head__lead">
          {counted(collegeEntries.length, ["колледж", "колледжа", "колледжей"])}
          , техникумов и училищ. Ищите по названию, региону и городу.
        </p>
        <p className="page-head__meta">{historicalNotice}</p>
      </header>

      <FilterForm
        active={active}
        resetHref={href(1, true)}
        search={
          <div className="search" role="search">
            <input
              className="search__input"
              type="search"
              name="q"
              maxLength={160}
              defaultValue={result.query}
              placeholder="Например, медицинский колледж"
              aria-label="Название или адрес колледжа"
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
          <section aria-label="Колледжи">
            <div className="result-bar">
              <p className="result-bar__count" role="status">
                {result.total > 0
                  ? `Найдено ${formatNumber(result.total)} из ${formatNumber(collegeEntries.length)}`
                  : "Ничего не найдено"}
              </p>
            </div>
            {result.entries.length > 0 ? (
              <ul className="ledger">
                {result.entries.map((entry) => {
                  const profile = getCollegeProfile(entry.slug);
                  return (
                    <li key={entry.slug} className="ledger__row">
                      <div className="stack stack--tight">
                        <h2 className="ledger__title">
                          <Link
                            href={`/colleges/${entry.slug}`}
                            prefetch={false}
                          >
                            {entry.name}
                          </Link>
                        </h2>
                        <p className="ledger__meta">
                          {entry.city && <b>{entry.city}</b>}
                          <span>{entry.region}</span>
                          {entry.ownership === "private" && (
                            <span>частный</span>
                          )}
                        </p>
                        {entry.address && (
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
                            студентов в 2025 году:{" "}
                            {formatNumber(entry.studentsAsPublished)}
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
                    Сбросить поиск
                  </Link>
                }
              >
                <p>
                  Попробуйте часть названия без слова «колледж» или уберите
                  фильтр по городу.
                </p>
              </EmptyState>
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
          <label className="field__label" htmlFor="college-region">
            Регион
          </label>
          <select
            className="select"
            id="college-region"
            name="region"
            defaultValue={result.region}
            key={`region:${result.region}`}
          >
            <option value="">Все регионы</option>
            {collegeRegions.map((region) => (
              <option key={region}>{region}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="field__label" htmlFor="college-city">
            Город или населённый пункт
          </label>
          <select
            className="select"
            id="college-city"
            name="city"
            defaultValue={result.city}
            key={`city:${result.region}:${result.city}`}
          >
            <option value="">Все населённые пункты</option>
            {result.cities.map((city) => (
              <option key={city}>{city}</option>
            ))}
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
