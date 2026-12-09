import type { Metadata } from "next";
import Link from "next/link";
import { Hint } from "@/components/hint";
import { Icon, type IconName } from "@/components/icon";
import { HeroArt } from "@/components/illustrations";
import { ResultRow } from "@/components/result-row";
import { offeringCount } from "@/lib/catalog/offering-sets";
import {
  parseSearchQuery,
  searchCatalog,
  searchTotals,
} from "@/lib/catalog/search";
import type { ListingLevel } from "@/lib/catalog/search-index";
import { getCatalog } from "@/lib/catalog/server";
import { collegeDirectoryEntries } from "@/lib/colleges/directory";
import { collegeProfiles } from "@/lib/colleges/profiles";
import { formatNumber } from "@/lib/ui/format";

export const metadata: Metadata = {
  title: { absolute: "Поступай — вузы, колледжи и программы России" },
  description:
    "Найдите программу, вуз или колледж. Проходные баллы, места и цены с годом и ссылкой на источник.",
};

const levelIcons: Record<ListingLevel, IconName> = {
  bachelor: "bachelor",
  specialist: "specialist",
  master: "master",
  postgraduate: "postgraduate",
  residency: "residency",
  college: "vocational",
  other: "other",
};

export default async function HomePage() {
  const [catalog, totals, examples] = await Promise.all([
    getCatalog(),
    searchTotals(),
    searchCatalog(parseSearchQuery({ level: "bachelor", funding: "budget" })),
  ]);
  const colleges = collegeDirectoryEntries.filter(
    (entry) => entry.kind === "college",
  ).length;
  const withListings = catalog.directoryDetails.filter(
    (details) => offeringCount(details) > 0,
  ).length;
  const withResults = catalog.directoryDetails.filter(
    (details) => (details.admissionFacts?.length ?? 0) > 0,
  );
  const facts = withResults.reduce(
    (sum, details) => sum + details.admissionFacts!.length,
    0,
  );

  return (
    <>
      <section className="shell hero" aria-labelledby="home-title">
        <div className="hero__main">
          <h1 id="home-title" className="hero__title">
            Найдите, куда поступать
          </h1>
          <form
            className="search search--hero hero__search"
            action="/programs"
            role="search"
          >
            <input
              className="search__input"
              type="search"
              name="q"
              maxLength={120}
              placeholder="Программа, код или вуз"
              aria-label="Программа, код направления или вуз"
              autoComplete="off"
              enterKeyHint="search"
            />
            <button className="search__go" type="submit">
              <Icon name="search" />
              Найти
            </button>
          </form>
          <ul className="stats hero__stats">
            <li>
              <Link className="stat" href="/universities">
                <Icon name="university" />
                <b>{formatNumber(catalog.universities.length)}</b> вузов
              </Link>
            </li>
            <li>
              <Link className="stat" href="/colleges">
                <Icon name="college" />
                <b>{formatNumber(colleges)}</b> колледжей
              </Link>
            </li>
            <li>
              <Link className="stat" href="/programs">
                <Icon name="bachelor" />
                <b>{formatNumber(totals.total)}</b> программ
              </Link>
            </li>
          </ul>
        </div>
        <div className="hero__art">
          <HeroArt />
        </div>
      </section>

      <section className="shell section" aria-labelledby="home-levels-title">
        <div className="section__head">
          <h2 id="home-levels-title">Уровни</h2>
        </div>
        <ul className="tiles">
          {totals.levels
            .filter((level) => level.count > 0 && level.key !== "other")
            .map((level) => (
              <li key={level.key}>
                <Link className="tile" href={`/programs?level=${level.key}`}>
                  <span className="tile-icon">
                    <Icon name={levelIcons[level.key]} />
                  </span>
                  <span className="tile__name">{level.label}</span>
                  <span className="tile__count">
                    {formatNumber(level.count)}
                  </span>
                </Link>
              </li>
            ))}
          <li>
            <Link className="tile" href="/colleges">
              <span className="tile-icon">
                <Icon name="college" />
              </span>
              <span className="tile__name">Колледжи</span>
              <span className="tile__count">{formatNumber(colleges)}</span>
            </Link>
          </li>
        </ul>
      </section>

      {examples.rows.length > 0 && (
        <section className="band" aria-labelledby="home-example-title">
          <div className="shell section">
            <div className="section__head">
              <div className="with-hint">
                <h2 id="home-example-title">С проходными баллами</h2>
                <Hint label="Как читать запись">
                  Акцентным цветом выделен бюджет, платное — обычным. У числа
                  указан год, рядом — ссылка на документ вуза.
                </Hint>
              </div>
              <Link
                className="btn btn--quiet btn--small"
                href="/programs?level=bachelor&funding=budget"
              >
                Все {formatNumber(examples.matched)}
              </Link>
            </div>
            <ol className="ledger">
              {examples.rows.slice(0, 3).map((row) => (
                <ResultRow key={row.id} row={row} />
              ))}
            </ol>
          </div>
        </section>
      )}

      <section className="shell section" aria-labelledby="home-tools-title">
        <div className="section__head">
          <h2 id="home-tools-title">Инструменты</h2>
        </div>
        <ul className="tiles tiles--wide">
          <li>
            <Link className="tile tile--tool" href="/match">
              <span className="tile-icon">
                <Icon name="chances" />
              </span>
              <span className="tile__name">Шансы по ЕГЭ</span>
              <span className="tile__note">Баллы против проходных</span>
            </Link>
          </li>
          <li>
            <Link className="tile tile--tool" href="/compare">
              <span className="tile-icon">
                <Icon name="compare" />
              </span>
              <span className="tile__name">Сравнение</span>
              <span className="tile__note">До 20 программ рядом</span>
            </Link>
          </li>
          <li>
            <Link className="tile tile--tool" href="/account">
              <span className="tile-icon">
                <Icon name="tracker" />
              </span>
              <span className="tile__name">Трекер</span>
              <span className="tile__note">Сроки и документы</span>
            </Link>
          </li>
        </ul>
      </section>

      <section className="shell section" aria-labelledby="home-coverage-title">
        <div className="section__head">
          <div className="with-hint">
            <h2 id="home-coverage-title">В каталоге</h2>
            <Hint label="Откуда данные">
              Данные собираются из документов вузов. Карточки заполнены
              неравномерно: чего вуз не опубликовал, того в карточке нет.{" "}
              <Link href="/methodology">Как устроены данные</Link>
            </Hint>
          </div>
        </div>
        <dl className="facts">
          <div className="fact">
            <dt className="fact__label">вузов с направлениями</dt>
            <dd className="fact__value">{formatNumber(withListings)}</dd>
          </div>
          <div className="fact">
            <dt className="fact__label">программ с условиями приёма</dt>
            <dd className="fact__value">
              {formatNumber(catalog.programs.length)}
            </dd>
          </div>
          <div className="fact">
            <dt className="fact__label">
              результатов приёма в {withResults.length} вузах
            </dt>
            <dd className="fact__value">{formatNumber(facts)}</dd>
          </div>
          <div className="fact">
            <dt className="fact__label">профилей колледжей</dt>
            <dd className="fact__value">
              {formatNumber(collegeProfiles.length)}
            </dd>
          </div>
        </dl>
      </section>
    </>
  );
}
