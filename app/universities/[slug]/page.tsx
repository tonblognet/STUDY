import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { DataSourceLink } from "@/components/data-status";
import { HseCampusAdmissions } from "@/components/hse-campus-admissions";
import { HseProgramExplorer } from "@/components/hse-program-explorer";
import { HseScoreArchive } from "@/components/hse-score-archive";
import {
  MguMap,
  MguPrograms,
  MguScoreArchive,
} from "@/components/mgu-explorer";
import { Pagination } from "@/components/pagination";
import { ResultRow } from "@/components/result-row";
import { UniversityAdmissionCampaign } from "@/components/university-admission-campaign";
import { UniversityAdmissionFacts } from "@/components/university-admission-facts";
import { UniversityFaculties } from "@/components/university-faculties";
import { UniversityLevelConditions } from "@/components/university-level-conditions";
import { UniversityLogo } from "@/components/university-logo";
import {
  missingDirectoryFields,
  UniversityVerifiedDetails,
} from "@/components/university-verified-details";
import { directoryOfferings } from "@/lib/catalog/offerings";
import {
  parseSearchQuery,
  searchCatalog,
  type SearchQuery,
} from "@/lib/catalog/search";
import { getCatalog } from "@/lib/catalog/server";
import { hseExplorerData, hseScoreArchiveData } from "@/lib/hse-explorer-data";
import {
  getMguProgramTitle,
  mguCatalogPrograms,
  mguPassingScoreRecords,
} from "@/lib/mgu-data";
import { mguDormitoryConditions } from "@/lib/mgu-details";
import { universityTypeLabel } from "@/lib/moscow-universities";
import { formatDate, formatNumber, sourceHost } from "@/lib/ui/format";
import { officialWebsite } from "@/lib/website-health";

type Search = Record<string, string | string[] | undefined>;

export async function generateMetadata({
  params,
}: {
  params: Promise<{ slug: string }>;
}): Promise<Metadata> {
  const { slug } = await params;
  const catalog = await getCatalog();
  const university = catalog.universities.find((item) => item.slug === slug);
  return {
    title: university?.shortName ?? "Вуз",
    description: university?.description,
  };
}

function directionsHref(slug: string, query: SearchQuery): string {
  const params = new URLSearchParams();
  if (query.q) params.set("code", query.q);
  if (query.level) params.set("level", query.level);
  if (query.page > 1) params.set("page", String(query.page));
  const text = params.toString();
  return `/universities/${slug}${text ? `?${text}` : ""}#directions`;
}

export default async function UniversityPage({
  params,
  searchParams,
}: {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Search>;
}) {
  const { slug } = await params;
  const search = await searchParams;
  const catalog = await getCatalog();
  const university = catalog.universities.find((item) => item.slug === slug);
  if (!university) notFound();
  const related = catalog.programs.filter(
    (program) => program.universitySlug === slug,
  );
  const details = catalog.directoryDetails.find(
    (item) => item.universitySlug === slug,
  );
  const campaign = catalog.admissionCampaigns.find(
    (item) => item.universitySlug === slug,
  );
  const factProfile = catalog.universityFacts.find(
    (item) => item.universitySlug === slug,
  );
  const isMgu = slug === "mgu";
  const hseResources = slug === "hse" ? details?.admissionResources : undefined;
  const facts = details?.admissionFacts ?? [];
  const faculties = details?.faculties ?? [];

  // Programs and listings of this university: the same server search as the
  // catalog, restricted to one university and driven by the page address.
  const code =
    (Array.isArray(search.code) ? search.code[0] : search.code)?.trim() ?? "";
  const directions = await searchCatalog({
    ...parseSearchQuery({ level: search.level, page: search.page }),
    q: code.slice(0, 120),
    university: slug,
  });
  const allDirections =
    directions.query.q || directions.query.level
      ? await searchCatalog({ ...parseSearchQuery({}), university: slug })
      : directions;
  const hasDirections = allDirections.matched > 0 && !hseResources;
  const offerings = hseResources ? await directoryOfferings(details) : [];

  const admissionsUrl =
    university.admissionsUrl ?? details?.fields.admissionsUrl?.value;
  const website = officialWebsite(university);
  const admissionsPhone =
    university.admissionsPhone ?? details?.fields.admissionsPhone?.value;
  const admissionsEmail =
    university.admissionsEmail ?? details?.fields.admissionsEmail?.value;
  const phones = Array.from(
    new Set(admissionsPhone?.split(";").map((label) => label.trim()) ?? []),
  ).map((label) => ({ label, dialNumber: label.replace(/[ ()-]/g, "") }));
  const linkablePhones = phones.every(({ dialNumber }) =>
    /^\+?[0-9]{7,15}$/.test(dialNumber),
  );
  const emailHref =
    admissionsEmail &&
    /^[^\s@<>?&#]+@[^\s@<>?&#]+\.[^\s@<>?&#]+$/.test(admissionsEmail)
      ? `mailto:${admissionsEmail}`
      : null;
  const address = factProfile?.facts.address;
  const hostel = details?.fields.hostelInfo;
  const hasHostel =
    isMgu || Boolean(hostel) || Boolean(university.dormitoriesCount);
  const hasMilitary = university.militaryCenter !== null;
  const hasContacts = Boolean(
    address?.value ||
      admissionsPhone ||
      admissionsEmail ||
      admissionsUrl ||
      website,
  );

  const missing = [
    !related.length && !campaign ? "условия приёма по программам" : null,
    !facts.length && !isMgu && !hseResources
      ? "проходные баллы и цены прошлых лет"
      : null,
    !allDirections.matched ? "перечень направлений" : null,
    !faculties.length ? "факультеты" : null,
    !hasHostel ? "сведения об общежитии" : null,
    !hasMilitary ? "сведения о военном учебном центре" : null,
  ].filter((item): item is string => Boolean(item));
  // What the card already shows from another source is not listed as missing.
  const shownElsewhere = new Set([
    "о вузе",
    "официальное сокращение",
    "раздел для поступающих",
    ...(address?.value ? ["адрес организации"] : []),
    ...(university.directory?.legalName ? ["юридическое наименование"] : []),
    ...(admissionsPhone ? ["телефон приёмной комиссии"] : []),
    ...(admissionsEmail ? ["электронная почта приёмной комиссии"] : []),
  ]);
  const missingFields = missingDirectoryFields(details).filter(
    (label) => !shownElsewhere.has(label),
  );

  const nav = [
    related.length > 0 && (isMgu || hseResources)
      ? ["#programs", "Программы"]
      : null,
    hseResources?.pathways?.length ? ["#levels", "Условия по уровням"] : null,
    campaign ? ["#campaign", `Приём ${campaign.year}`] : null,
    facts.length > 0 ? ["#admission-results", "Баллы и цены"] : null,
    hasDirections ? ["#directions", "Направления"] : null,
    isMgu || hseResources ? ["#archive", "Архив баллов"] : null,
    faculties.length > 0 ? ["#faculties", "Факультеты"] : null,
    details ? ["#about", "Сведения"] : null,
    hasHostel || hasMilitary ? ["#campus", "Общежитие и ВУЦ"] : null,
    hasContacts ? ["#contacts", "Контакты"] : null,
  ].filter((item): item is [string, string] => Boolean(item));

  return (
    <>
      <header className="passport">
        <div className="shell">
          <ol className="crumbs">
            <li>
              <Link href="/universities">Вузы</Link>
            </li>
            <li>{university.city}</li>
          </ol>
          <div className="passport__top">
            <UniversityLogo university={university} size="lg" />
            <div>
              <p className="passport__kind">
                <span>{universityTypeLabel(university)}</span>
                <span>{university.city}</span>
                {university.foundedYear && (
                  <span>основан в {university.foundedYear} году</span>
                )}
              </p>
              <h1
                className={
                  university.name.length > 60
                    ? "passport__title passport__title--long"
                    : "passport__title"
                }
              >
                {university.name}
              </h1>
            </div>
          </div>
          {university.description && (
            <p className="passport__lead">{university.description}</p>
          )}
          <div className="passport__actions">
            {admissionsUrl && (
              <a
                className="btn out"
                href={admissionsUrl}
                target="_blank"
                rel="noreferrer"
              >
                Приёмная комиссия
              </a>
            )}
            {website && (
              <a
                className={admissionsUrl ? "btn btn--quiet out" : "btn out"}
                href={website}
                target="_blank"
                rel="noreferrer"
              >
                Официальный сайт
              </a>
            )}
            {related.length > 0 && (
              <Link className="btn btn--quiet" href="/match">
                Проверить свои баллы
              </Link>
            )}
          </div>
          {(related.length > 0 ||
            allDirections.matched > 0 ||
            facts.length > 0 ||
            faculties.length > 0) && (
            <dl className="facts passport__facts">
              {related.length > 0 && (
                <div className="fact">
                  <dt className="fact__label">программ с условиями приёма</dt>
                  <dd className="fact__value">
                    <span className="mark">{formatNumber(related.length)}</span>
                  </dd>
                  <dd className="fact__note">
                    из них полностью проверено{" "}
                    {
                      related.filter((row) => row.trust.status === "verified")
                        .length
                    }
                  </dd>
                </div>
              )}
              {allDirections.matched > 0 && (
                <div className="fact">
                  <dt className="fact__label">программ и направлений всего</dt>
                  <dd className="fact__value">
                    {formatNumber(allDirections.matched)}
                  </dd>
                </div>
              )}
              {facts.length > 0 && (
                <div className="fact">
                  <dt className="fact__label">результатов приёма</dt>
                  <dd className="fact__value">{formatNumber(facts.length)}</dd>
                  <dd className="fact__note">баллы, места и цены по годам</dd>
                </div>
              )}
              {faculties.length > 0 && (
                <div className="fact">
                  <dt className="fact__label">факультетов и институтов</dt>
                  <dd className="fact__value">
                    {formatNumber(faculties.length)}
                  </dd>
                </div>
              )}
            </dl>
          )}
          {university.directory && (
            <p className="src passport__source">
              {university.directory.legalName}. {university.directory.note}{" "}
              <a
                href={university.directory.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Источник сведений об организации:{" "}
                {sourceHost(university.directory.sourceUrl)}
              </a>
              . Период источника: {university.directory.sourceYear}, проверено{" "}
              {formatDate(university.directory.checkedAt)}.
              {university.logoUrl && (
                <>
                  {" "}
                  <a
                    href={university.logoSourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Источник символики
                  </a>
                  .
                </>
              )}
            </p>
          )}
        </div>
      </header>

      {nav.length > 1 && (
        <nav className="subnav" aria-label="Разделы страницы">
          <div className="shell">
            <ul className="subnav__list">
              {nav.map(([href, label]) => (
                <li key={href}>
                  <a className="subnav__link" href={href}>
                    {label}
                  </a>
                </li>
              ))}
            </ul>
          </div>
        </nav>
      )}

      <div className="shell">
        {isMgu && (
          <MguPrograms
            rows={related.map((program) => {
              const seed = mguCatalogPrograms.find(
                (item) =>
                  item.faculty === program.faculty &&
                  item.code === program.code &&
                  getMguProgramTitle(item.description) === program.title,
              );
              const verified = (fact: typeof program.budgetPlacesValue) =>
                fact.status === "verified" ? fact.value : null;
              return {
                slug: program.slug,
                title: program.title,
                faculty: program.faculty ?? "Факультет уточняется",
                code: program.code,
                level: program.level,
                description: seed?.description ?? program.title,
                budget: program.budgetPlaces,
                paid: program.paidPlaces,
                budgetSource: program.budgetPlacesValue,
                paidSource: program.paidPlacesValue,
                exams: seed?.examGroups ?? [
                  ...program.subjects,
                  ...(program.dvi ? [program.dvi] : []),
                ],
                page: program.trust.sourcePage ?? seed?.page ?? 1,
                special: verified(program.quotas.special),
                separate: verified(program.quotas.separate),
                target: seed?.targetQuota ?? verified(program.quotas.target),
                requirements: program.examRequirements,
                dviMinimum: program.dviMinimum,
                tuition: program.tuitionValue,
                duration: program.durationValue,
                contact: program.admissionsContact,
                sourceUrl: program.sourceUrl,
              };
            })}
          />
        )}

        {hseResources && (
          <HseProgramExplorer
            {...hseExplorerData(related, offerings, hseResources.masterTuition)}
          />
        )}

        {hseResources?.pathways && (
          <UniversityLevelConditions pathways={hseResources.pathways} />
        )}

        {campaign && <UniversityAdmissionCampaign campaign={campaign} />}

        {facts.length > 0 && (
          <UniversityAdmissionFacts facts={facts} initialQuery={code} />
        )}

        {hasDirections && (
          <section
            id="directions"
            className="section"
            aria-labelledby="directions-heading"
          >
            <div className="section__head">
              <div>
                <h2 id="directions-heading">
                  {isMgu ? "Все направления" : "Программы и направления"}
                  <span className="section__count">
                    {formatNumber(allDirections.matched)}
                  </span>
                </h2>
                <p className="section__lead">
                  {related.length > 0
                    ? "Сначала программы с проверенными условиями приёма, затем направления из официального перечня вуза."
                    : "Направления из официального перечня вуза."}{" "}
                  Запись в перечне не подтверждает набор в этом году: условия
                  сверяйте по источнику. Эти записи пока не участвуют в подборе
                  по ЕГЭ.
                </p>
              </div>
            </div>
            <form
              className="tools tools--inline"
              method="get"
              action={`/universities/${slug}#directions`}
            >
              <div className="search" role="search">
                <input
                  className="search__input"
                  type="search"
                  name="code"
                  defaultValue={directions.query.q}
                  maxLength={120}
                  placeholder="Код или название направления"
                  aria-label="Поиск по направлениям вуза"
                />
                {directions.query.level && (
                  <input
                    type="hidden"
                    name="level"
                    value={directions.query.level}
                  />
                )}
                <button className="search__go" type="submit">
                  Найти
                </button>
              </div>
              {(directions.query.q || directions.query.level) && (
                <p className="result-bar__count" role="status">
                  Найдено: {formatNumber(directions.matched)} из{" "}
                  {formatNumber(allDirections.matched)}
                </p>
              )}
            </form>
            <nav aria-label="Уровень образования">
              <ul className="chips chips--scroll">
                <li>
                  <Link
                    className="chip"
                    href={directionsHref(slug, {
                      ...directions.query,
                      level: "",
                      page: 1,
                    })}
                    aria-current={
                      directions.query.level === "" ? "true" : undefined
                    }
                    scroll={false}
                  >
                    Все уровни
                  </Link>
                </li>
                {directions.levels
                  .filter(
                    (level) =>
                      level.count > 0 || level.key === directions.query.level,
                  )
                  .map((level) => (
                    <li key={level.key}>
                      <Link
                        className="chip"
                        href={directionsHref(slug, {
                          ...directions.query,
                          level: level.key,
                          page: 1,
                        })}
                        aria-current={
                          directions.query.level === level.key
                            ? "true"
                            : undefined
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
            {directions.rows.length > 0 ? (
              <ol className="ledger directions__list">
                {directions.rows.map((row) => (
                  <ResultRow
                    key={row.id}
                    row={row}
                    showUniversity={false}
                    linked={row.kind === "program"}
                  />
                ))}
              </ol>
            ) : (
              <div className="state directions__list">
                <h3 className="state__title">
                  Такого направления в перечне нет
                </h3>
                <p className="state__text">
                  Проверьте код или название.{" "}
                  <Link href={`/universities/${slug}#directions`}>
                    Показать весь перечень
                  </Link>
                </p>
              </div>
            )}
            <Pagination
              page={directions.query.page}
              pages={directions.pages}
              label="Страницы перечня направлений"
              href={(page) =>
                directionsHref(slug, { ...directions.query, page })
              }
            />
          </section>
        )}

        {isMgu && <MguScoreArchive records={mguPassingScoreRecords} />}
        {hseResources && (
          <HseScoreArchive data={hseScoreArchiveData(hseResources.archive)} />
        )}

        {faculties.length > 0 && (
          <UniversityFaculties
            title={
              slug === "hse"
                ? "Учебные подразделения и аспирантские школы"
                : undefined
            }
            rows={faculties.map(({ name, url, sourceUrl, checkedAt }) => ({
              name,
              url,
              sourceUrl,
              checkedAt,
            }))}
          />
        )}

        {details && <UniversityVerifiedDetails details={details} />}

        {(hasHostel || hasMilitary) && (
          <section
            id="campus"
            className="section"
            aria-labelledby="campus-heading"
          >
            <div className="section__head">
              <h2 id="campus-heading">Общежитие и военный учебный центр</h2>
            </div>
            <div className="cols">
              {hasHostel && (
                <article className="panel stack stack--tight">
                  <h3 className="panel__title">Общежитие</h3>
                  <p>
                    <strong>
                      {isMgu
                        ? "Дом студента МГУ"
                        : (hostel?.value ??
                          `Корпусов: ${university.dormitoriesCount}`)}
                    </strong>
                  </p>
                  <p className="ledger__note">
                    {isMgu
                      ? mguDormitoryConditions.value
                      : "Наличие общежития у вуза не означает автоматического предоставления места. Условия зависят от программы, категории и конкурса."}
                  </p>
                  {isMgu ? (
                    <p>
                      <DataSourceLink field={mguDormitoryConditions} />
                    </p>
                  ) : (
                    (hostel?.sourceUrl ??
                      university.factsSourceUrl ??
                      website) && (
                      <p className="src">
                        {hostel ? `${hostel.sourceYear} год, ` : ""}
                        <a
                          href={
                            hostel?.sourceUrl ??
                            university.factsSourceUrl ??
                            website ??
                            undefined
                          }
                          target="_blank"
                          rel="noreferrer"
                        >
                          проверить у вуза
                        </a>
                        {hostel
                          ? `, проверено ${formatDate(hostel.checkedAt)}`
                          : ""}
                      </p>
                    )
                  )}
                </article>
              )}
              {hasMilitary && (
                <article className="panel stack stack--tight">
                  <h3 className="panel__title">Военный учебный центр</h3>
                  <p>
                    <strong>
                      {university.militaryCenter
                        ? "Наличие подтверждено"
                        : "Военного учебного центра нет"}
                    </strong>
                  </p>
                  <p className="ledger__note">
                    Приём в ВУЦ проходит отдельно и зависит от формы обучения,
                    здоровья и конкурсного отбора.
                  </p>
                  {university.militaryCenterSourceUrl && (
                    <p className="src">
                      <a
                        href={university.militaryCenterSourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Официальная страница ВУЦ
                      </a>
                      {university.militaryCenterCheckedAt
                        ? `, проверено ${formatDate(university.militaryCenterCheckedAt)}`
                        : ""}
                    </p>
                  )}
                </article>
              )}
            </div>
          </section>
        )}

        {hseResources && <HseCampusAdmissions data={hseResources.services} />}
        {isMgu && <MguMap />}

        {hasContacts && (
          <section
            id="contacts"
            className="section"
            aria-labelledby="contacts-heading"
          >
            <div className="section__head">
              <h2 id="contacts-heading">
                {admissionsUrl || admissionsPhone || admissionsEmail
                  ? "Приёмная комиссия"
                  : "Адрес и сайт"}
              </h2>
            </div>
            <dl className="spec">
              {address?.value && (
                <div className="spec__row">
                  <dt className="spec__key">
                    {isMgu ? "Общий адрес университета" : "Адрес организации"}
                  </dt>
                  <dd className="spec__val stack stack--tight">
                    <address>{address.value}</address>
                    <DataSourceLink field={address} />
                    <span className="ledger__note">
                      Перед поездкой уточните корпус и место приёма на сайте
                      вуза.
                    </span>
                  </dd>
                </div>
              )}
              {admissionsPhone && (
                <div className="spec__row">
                  <dt className="spec__key">Телефон приёмной комиссии</dt>
                  <dd className="spec__val cluster">
                    {linkablePhones
                      ? phones.map(({ label, dialNumber }) => (
                          <a href={`tel:${dialNumber}`} key={label}>
                            {label}
                          </a>
                        ))
                      : admissionsPhone}
                  </dd>
                </div>
              )}
              {admissionsEmail && (
                <div className="spec__row">
                  <dt className="spec__key">Электронная почта</dt>
                  <dd className="spec__val">
                    {emailHref ? (
                      <a href={emailHref}>{admissionsEmail}</a>
                    ) : (
                      admissionsEmail
                    )}
                  </dd>
                </div>
              )}
              {(isMgu || admissionsUrl || website) && (
                <div className="spec__row">
                  <dt className="spec__key">На сайте вуза</dt>
                  <dd className="spec__val">
                    <a
                      className="out"
                      href={
                        isMgu
                          ? "https://cpk.msu.ru/pk"
                          : (admissionsUrl ?? website ?? undefined)
                      }
                      target="_blank"
                      rel="noreferrer"
                    >
                      {admissionsUrl || isMgu
                        ? "Официальный раздел поступления"
                        : "Официальный сайт"}
                    </a>
                  </dd>
                </div>
              )}
            </dl>
          </section>
        )}

        {isMgu && (
          <section className="section" aria-labelledby="mgu-resources-heading">
            <div className="section__head">
              <h2 id="mgu-resources-heading">Подготовиться к поступлению</h2>
            </div>
            <ul className="columns-list">
              <li>
                <a
                  className="out"
                  href="https://cpk.msu.ru/"
                  target="_blank"
                  rel="noreferrer"
                >
                  Кампания 2026
                </a>
                <p className="ledger__note">
                  Сроки, способы подачи документов и текущие объявления ЦПК
                </p>
              </li>
              <li>
                <a
                  className="out"
                  href="https://cpk.msu.ru/files/2026/minimum.pdf"
                  target="_blank"
                  rel="noreferrer"
                >
                  Минимальные баллы
                </a>
                <p className="ledger__note">
                  Порог участия в конкурсе, особые требования факультетов и ДВИ
                </p>
              </li>
              <li>
                <a
                  className="out"
                  href="https://cpk.msu.ru/legal"
                  target="_blank"
                  rel="noreferrer"
                >
                  Официальные документы
                </a>
                <p className="ledger__note">
                  Правила приёма, документы об образовании, архивы и стоимость
                </p>
              </li>
              <li>
                <a
                  className="out"
                  href="https://cpk.msu.ru/entrance/2025"
                  target="_blank"
                  rel="noreferrer"
                >
                  Задания ДВИ
                </a>
                <p className="ledger__note">
                  Официальные варианты испытаний 2025 года для подготовки
                </p>
              </li>
            </ul>
            <p className="ledger__note more">
              План приёма и архив получены 27 августа 2026 года. Даты повторной
              проверки минимумов, стоимости, сроков обучения и контактов указаны
              у каждого значения вместе с источником. Данные до 2011 года в этот
              архив не внесены.
            </p>
          </section>
        )}

        {(missing.length > 0 || missingFields.length > 0) && (
          <section className="section" aria-labelledby="missing-heading">
            <div className="note">
              <h2 id="missing-heading" className="note__title">
                Чего в карточке пока нет
              </h2>
              <p>
                {[...missing, ...missingFields].join(", ")}. Мы добавляем
                сведения только из документов вуза и не заполняем пробелы
                догадками.
                {(admissionsUrl ?? website) && (
                  <>
                    {" "}
                    Актуальное смотрите{" "}
                    <a
                      href={admissionsUrl ?? website ?? undefined}
                      target="_blank"
                      rel="noreferrer"
                    >
                      на сайте вуза
                    </a>
                    .
                  </>
                )}
              </p>
            </div>
          </section>
        )}
      </div>
    </>
  );
}
