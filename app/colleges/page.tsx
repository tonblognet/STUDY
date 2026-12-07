import type { Metadata } from "next";
import Link from "next/link";
import {
  collegeEntries,
  collegeRegions,
  historicalNotice,
  ownershipLabels,
  searchColleges,
} from "@/lib/colleges/directory";
import styles from "./colleges.module.css";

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
  function pageHref(page: number) {
    const query = new URLSearchParams();
    for (const [key, value] of Object.entries({
      q: result.query,
      region: result.region,
      city: result.city,
      ownership: result.ownership,
    })) {
      if (value) query.set(key, value);
    }
    if (page > 1) query.set("page", String(page));
    const suffix = query.toString();
    return suffix ? `/colleges?${suffix}` : "/colleges";
  }

  return (
    <div className={`container ${styles.page}`}>
      <header className={styles.hero}>
        <h1>Колледжи России</h1>
        <p>
          Найдите колледж, техникум или училище по названию и местоположению.
        </p>
        <p className={styles.notice}>{historicalNotice}</p>
      </header>
      <form
        className={styles.filters}
        action="/colleges"
        method="get"
        aria-label="Поиск колледжей"
      >
        <label className={styles.query}>
          Название или адрес
          <input
            type="search"
            name="q"
            maxLength={160}
            defaultValue={result.query}
            placeholder="Например, медицинский колледж"
          />
        </label>
        <label>
          Регион
          <select name="region" defaultValue={result.region}>
            <option value="">Все регионы</option>
            {collegeRegions.map((region) => (
              <option key={region}>{region}</option>
            ))}
          </select>
        </label>
        <label>
          Город или населённый пункт
          <select name="city" defaultValue={result.city}>
            <option value="">Все населённые пункты</option>
            {result.cities.map((city) => (
              <option key={city}>{city}</option>
            ))}
          </select>
        </label>
        <label>
          Форма собственности
          <select name="ownership" defaultValue={result.ownership}>
            <option value="">Любая</option>
            <option value="public">{ownershipLabels.public}</option>
            <option value="private">{ownershipLabels.private}</option>
          </select>
        </label>
        <div className={styles.actions}>
          <button type="submit" className="button button-primary">
            Найти
          </button>
          <Link href="/colleges">Сбросить</Link>
        </div>
      </form>
      <section aria-labelledby="college-results">
        <h2 className={styles.results} id="college-results">
          Найдено {result.total.toLocaleString("ru-RU")} из{" "}
          {collegeEntries.length.toLocaleString("ru-RU")}
        </h2>
        {result.entries.length === 0 ? (
          <p>Колледжи по заданным условиям не найдены.</p>
        ) : (
          <ul className={styles.grid}>
            {result.entries.map((entry) => (
              <li key={entry.slug} className={styles.card}>
                <p className={styles.location}>
                  {[entry.city, entry.region].filter(Boolean).join(" · ")}
                </p>
                <h3>
                  <Link href={`/colleges/${entry.slug}`} prefetch={false}>
                    {entry.name}
                  </Link>
                </h3>
                <p>{entry.address || "Адрес не указан"}</p>
                <p className={styles.location}>
                  {ownershipLabels[entry.ownership]}
                </p>
              </li>
            ))}
          </ul>
        )}
        {result.pages > 1 && (
          <nav className={styles.pagination} aria-label="Страницы колледжей">
            {result.page > 1 && (
              <Link href={pageHref(result.page - 1)}>Назад</Link>
            )}
            <span>
              Страница {result.page} из {result.pages}
            </span>
            {result.page < result.pages && (
              <Link href={pageHref(result.page + 1)}>Дальше</Link>
            )}
          </nav>
        )}
      </section>
    </div>
  );
}
