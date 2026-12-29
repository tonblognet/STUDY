import type { Metadata } from "next";
import Link from "next/link";
import { Hint } from "@/components/hint";
import { Icon, type IconName } from "@/components/icon";
import { CampusPanorama } from "@/components/campus-panorama";
import { CatalogInput } from "@/components/catalog-input";
import { HomeGuide } from "@/components/home-guide";
import { getSessionUser } from "@/lib/auth/session";
import { ResultRow } from "@/components/result-row";
import { campuses } from "@/lib/campuses";
import { offeringCount } from "@/lib/catalog/offering-sets";
import { searchTotals } from "@/lib/catalog/search";
import type { ListingLevel } from "@/lib/catalog/search-index";
import { getCatalog } from "@/lib/catalog/server";
import { collegeDirectoryEntries } from "@/lib/colleges/directory";
import { collegeProfiles } from "@/lib/colleges/profiles";
import { formatNumber } from "@/lib/ui/format";

export const metadata: Metadata = {
  title: { absolute: "Поступай — вузы, колледжи и программы России" },
  description:
    "Найди программу, вуз или колледж. Проходные баллы, места и цены с годом и ссылкой на источник.",
};

const levelIcons: Record<ListingLevel, IconName> = {
  bachelor: "bachelor",
  specialist: "specialist",
  basic: "bachelor",
  master: "master",
  postgraduate: "postgraduate",
  residency: "residency",
  college: "vocational",
  other: "other",
};

export default async function HomePage() {
  const [user, catalog, totals] = await Promise.all([
    getSessionUser(),
    getCatalog(),
    searchTotals(),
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
  const cities = Object.fromEntries(
    catalog.universities
      .filter((school) =>
        campuses.some((campus) => campus.slug === school.slug),
      )
      .map((school) => [school.slug, school.city]),
  );

  return (
    <>
      <CampusPanorama cities={cities} />
      <HomeGuide />
      <section
        className="feature shell stack stack--loose"
        id="finder"
        aria-labelledby="finder-title"
      >
        <h2 className="feature__title" id="finder-title">
          Выбери направление или вуз
        </h2>
        <form
          className="search search--hero finder__form"
          action="/programs"
          role="search"
          aria-label="Подбор программ"
        >
          <CatalogInput />
          <button className="search__go" type="submit">
            <Icon name="search" />
            Поступить!
          </button>
        </form>
        <nav className="finder__links" aria-label="Каталоги">
          <Link href="/programs">
            <Icon name="bachelor" />
            Программы <span>{formatNumber(totals.total)}</span>
          </Link>
          <Link href="/universities">
            <Icon name="university" />
            Вузы <span>{formatNumber(catalog.universities.length)}</span>
          </Link>
          <Link href="/colleges">
            <Icon name="college" />
            Колледжи <span>{formatNumber(colleges)}</span>
          </Link>
        </nav>
        <ul className="finder__levels" aria-label="Уровни образования">
          {totals.levels
            .filter((level) => level.count > 0 && level.key !== "other")
            .map((level) => (
              <li key={level.key}>
                <Link href={`/programs?level=${level.key}`}>
                  <b>
                    <Icon name={levelIcons[level.key]} />
                    {level.label}
                  </b>
                  <span>{formatNumber(level.count)}</span>
                </Link>
              </li>
            ))}
        </ul>
      </section>
      {totals.examples.length > 0 && (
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
                Бакалавриат на бюджете
              </Link>
            </div>
            <ol className="ledger">
              {totals.examples.map((row) => (
                <ResultRow key={row.id} row={row} />
              ))}
            </ol>
          </div>
        </section>
      )}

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
      <section
        className="feature shell feature__layout"
        aria-labelledby="home-tools-title"
      >
        <div className="stack">
          <h2 id="home-tools-title" className="feature__title">
            Твой список вузов
          </h2>
          <p className="feature__lead">
            {user
              ? "Сохраняй программы и вузы, следи за сроками и документами в кабинете."
              : "Добавляй вузы и направления в избранное. Войди, чтобы открыть свой список на другом устройстве и следить за сроками."}
          </p>
          <div className="cluster">
            <Link
              href={user ? "/account" : "/login?returnTo=/account"}
              className="btn feature__action"
            >
              {user ? "В кабинет" : "Войти"}
              <Icon name="forward" />
            </Link>
            {!user && <Link href="/register">Создать аккаунт</Link>}
          </div>
        </div>
        <ul className="feature__examples">
          <li>
            <Link href="/account/saved">
              Сохранённое
              <Icon name="bookmark" />
            </Link>
          </li>
          <li>
            <Link href="/match">
              Шансы по ЕГЭ
              <Icon name="chances" />
            </Link>
          </li>
          <li>
            <Link href="/compare">
              Сравнение программ
              <Icon name="compare" />
            </Link>
          </li>
          <li>
            <Link href="/account">
              Трекер поступления
              <Icon name="tracker" />
            </Link>
          </li>
        </ul>
      </section>
    </>
  );
}
