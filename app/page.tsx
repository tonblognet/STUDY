import type { Metadata } from "next";
import Link from "next/link";
import { Icon } from "@/components/icon";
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
import { counted, formatNumber } from "@/lib/ui/format";

export const metadata: Metadata = {
  title: { absolute: "Поступай — вузы, колледжи и программы России" },
  description:
    "Найдите программу, вуз или колледж. Проходные баллы, места и цены с годом и ссылкой на источник.",
};

const levelNotes: Record<ListingLevel, string> = {
  bachelor: "Первое высшее после школы или колледжа, обычно 4 года.",
  specialist: "Первое высшее с квалификацией специалиста, 5–6 лет.",
  master: "Следующая ступень после бакалавриата или специалитета.",
  postgraduate: "Научные специальности и подготовка диссертации.",
  residency: "Подготовка врачей после медицинского вуза.",
  college: "Программы СПО в вузах после 9 или 11 класса.",
  other: "Дополнительные и прочие программы из перечней вузов.",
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
  const collegeBranches = collegeDirectoryEntries.length - colleges;
  const withFields = catalog.directoryDetails.filter(
    (details) => Object.keys(details.fields).length > 0,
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
  const cities = new Set(catalog.universities.map((row) => row.city)).size;

  return (
    <>
      <section className="shell hero" aria-labelledby="home-title">
        <div className="hero__main">
          <h1 id="home-title" className="hero__title">
            Найдите, куда поступать
          </h1>
          <p className="hero__lead">
            {counted(catalog.universities.length, ["вуз", "вуза", "вузов"])} и
            филиалов, {counted(colleges, ["колледж", "колледжа", "колледжей"])},{" "}
            {counted(totals.total, ["программа", "программы", "программ"])} и
            направлений. У каждой цифры указаны год и источник.
          </p>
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
              placeholder="Программа, код направления или вуз"
              aria-label="Программа, код направления или вуз"
              autoComplete="off"
              enterKeyHint="search"
            />
            <button className="search__go" type="submit">
              <Icon name="search" />
              Найти
            </button>
          </form>
          <ul className="chips hero__chips" aria-label="Быстрый выбор">
            <li>
              <Link className="chip" href="/universities">
                Все вузы
              </Link>
            </li>
            <li>
              <Link className="chip" href="/colleges">
                Колледжи
              </Link>
            </li>
            <li>
              <Link className="chip" href="/match">
                Шансы по ЕГЭ
              </Link>
            </li>
            <li>
              <Link className="chip" href="/programs?funding=budget">
                С данными о бюджете
              </Link>
            </li>
          </ul>
        </div>
        <nav className="hero__levels" aria-labelledby="home-levels-title">
          <h2 id="home-levels-title" className="hero__levels-title">
            Или выберите уровень
          </h2>
          <ul className="levels">
            {totals.levels
              .filter((level) => level.count > 0 && level.key !== "other")
              .map((level) => (
                <li key={level.key}>
                  <Link
                    className="levels__row"
                    href={`/programs?level=${level.key}`}
                  >
                    <span className="levels__name">{level.label}</span>
                    <span className="levels__count">
                      {formatNumber(level.count)}
                    </span>
                    <span className="levels__note">
                      {levelNotes[level.key]}
                    </span>
                  </Link>
                </li>
              ))}
            <li>
              <Link className="levels__row" href="/colleges">
                <span className="levels__name">Колледжи</span>
                <span className="levels__count">{formatNumber(colleges)}</span>
                <span className="levels__note">
                  Справочник колледжей России и {formatNumber(collegeBranches)}{" "}
                  филиалов по мониторингу СПО.
                </span>
              </Link>
            </li>
          </ul>
        </nav>
      </section>

      {examples.rows.length > 0 && (
        <section className="band" aria-labelledby="home-example-title">
          <div className="shell section">
            <div className="section__head">
              <div>
                <h2 id="home-example-title">Так выглядит запись каталога</h2>
                <p className="section__lead">
                  Число, что оно значит, год и ссылка на документ вуза.{" "}
                  <span className="mark mark--budget">Зелёным</span> отмечен
                  бюджет, <span className="mark mark--paid">сиреневым</span> —
                  платное. Если вуз значение не опубликовал, строки с ним нет.
                </p>
              </div>
              <Link className="btn btn--quiet btn--small" href="/methodology">
                Как устроены данные
              </Link>
            </div>
            <ol className="ledger">
              {examples.rows.slice(0, 3).map((row) => (
                <ResultRow key={row.id} row={row} />
              ))}
            </ol>
            <p className="hero__more">
              <Link href="/programs?level=bachelor&funding=budget">
                Все программы бакалавриата с данными о бюджете:{" "}
                {formatNumber(examples.matched)}
              </Link>
            </p>
          </div>
        </section>
      )}

      <section className="shell section" aria-labelledby="home-coverage-title">
        <div className="section__head">
          <div>
            <h2 id="home-coverage-title">Что уже собрано</h2>
            <p className="section__lead">
              Каталог наполняется по документам вузов. Карточки заполнены
              неравномерно, поэтому показываем это прямо.
            </p>
          </div>
        </div>
        <dl className="facts">
          <div className="fact">
            <dt className="fact__label">вузов и филиалов</dt>
            <dd className="fact__value">
              {formatNumber(catalog.universities.length)}
            </dd>
            <dd className="fact__note">
              в {counted(cities, ["городе", "городах", "городах"])}; сведения и
              контакты есть у {formatNumber(withFields)}
            </dd>
          </div>
          <div className="fact">
            <dt className="fact__label">вузов с перечнем направлений</dt>
            <dd className="fact__value">{formatNumber(withListings)}</dd>
            <dd className="fact__note">
              всего {formatNumber(totals.total)} программ и направлений
            </dd>
          </div>
          <div className="fact">
            <dt className="fact__label">программ с проверенными условиями</dt>
            <dd className="fact__value">
              <span className="mark">
                {formatNumber(catalog.programs.length)}
              </span>
            </dd>
            <dd className="fact__note">
              экзамены, места, стоимость и проходные баллы по годам
            </dd>
          </div>
          <div className="fact">
            <dt className="fact__label">результатов приёма</dt>
            <dd className="fact__value">{formatNumber(facts)}</dd>
            <dd className="fact__note">
              баллы, места и цены из документов{" "}
              {counted(withResults.length, ["вуза", "вузов", "вузов"])}
            </dd>
          </div>
          <div className="fact">
            <dt className="fact__label">колледжей и филиалов</dt>
            <dd className="fact__value">
              {formatNumber(collegeDirectoryEntries.length)}
            </dd>
            <dd className="fact__note">
              подробные профили пока у {formatNumber(collegeProfiles.length)}
            </dd>
          </div>
        </dl>
      </section>

      <section className="shell section" aria-labelledby="home-tools-title">
        <div className="section__head">
          <h2 id="home-tools-title">Когда выбор сузился</h2>
        </div>
        <div className="cols cols--3">
          <article className="panel">
            <h3 className="panel__title">Оцените шансы по ЕГЭ</h3>
            <p>
              Введите баллы и сравните их с проходными прошлых лет. Расчёт
              показывает запас или нехватку и не обещает поступления.
            </p>
            <p className="panel__action">
              <Link className="btn btn--small" href="/match">
                Ввести баллы
              </Link>
            </p>
          </article>
          <article className="panel">
            <h3 className="panel__title">Сравните программы</h3>
            <p>
              До 20 программ рядом: экзамены, места, стоимость и баллы. Добавить
              программу можно из поиска или с её страницы.
            </p>
            <p className="panel__action">
              <Link className="btn btn--quiet btn--small" href="/compare">
                Открыть сравнение
              </Link>
            </p>
          </article>
          <article className="panel">
            <h3 className="panel__title">Ведите список подачи</h3>
            <p>
              В кабинете хранятся избранные программы, сроки и документы.
              Напоминания о дедлайнах приходят на почту.
            </p>
            <p className="panel__action">
              <Link className="btn btn--quiet btn--small" href="/account">
                Открыть кабинет
              </Link>
            </p>
          </article>
        </div>
      </section>
    </>
  );
}
