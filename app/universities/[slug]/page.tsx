import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { UniversityLogo } from "@/components/university-logo";
import { DATA_STATUS_LABELS } from "@/lib/admissions/constants";
import { getCatalog } from "@/lib/catalog/server";
import { directoryOfferings } from "@/lib/catalog/offerings";
import { formatPrice } from "@/lib/catalog/format";
import { HseProgramExplorer } from "@/components/hse-program-explorer";
import { HseScoreArchive } from "@/components/hse-score-archive";
import { HseCampusAdmissions } from "@/components/hse-campus-admissions";
import { hseExplorerData, hseScoreArchiveData } from "@/lib/hse-explorer-data";
import {
  MguMap,
  MguPrograms,
  MguScoreArchive,
} from "@/components/mgu-explorer";
import {
  getMguProgramTitle,
  mguCatalogPrograms,
  mguPassingScoreRecords,
} from "@/lib/mgu-data";
import { mguDormitoryConditions } from "@/lib/mgu-details";
import { DataSourceLink } from "@/components/data-status";
import { universityTypeLabel } from "@/lib/moscow-universities";
import { UniversityVerifiedDetails } from "@/components/university-verified-details";
import { UniversityOfferings } from "@/components/university-offerings";
import { UniversityAdmissionFacts } from "@/components/university-admission-facts";
import { UniversityAdmissionCampaign } from "@/components/university-admission-campaign";
import { officialWebsite } from "@/lib/website-health";
import styles from "./university-profile.module.css";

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

export default async function UniversityPage({
  params,
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const catalog = await getCatalog();
  const university = catalog.universities.find((item) => item.slug === slug);
  if (!university) notFound();
  const related = catalog.programs.filter(
    (program) => program.universitySlug === slug,
  );
  const directoryDetails = catalog.directoryDetails.find(
    (item) => item.universitySlug === slug,
  );
  const campaign = catalog.admissionCampaigns.find(
    (item) => item.universitySlug === slug,
  );
  const offerings = await directoryOfferings(directoryDetails);
  const hseResources = directoryDetails?.admissionResources;
  const admissionsUrl =
    university.admissionsUrl ?? directoryDetails?.fields.admissionsUrl?.value;
  const website = officialWebsite(university);
  const universityLink = admissionsUrl ?? website;
  const admissionsPhone =
    university.admissionsPhone ??
    directoryDetails?.fields.admissionsPhone?.value;
  const admissionsEmail =
    university.admissionsEmail ??
    directoryDetails?.fields.admissionsEmail?.value;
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
  const isMgu = slug === "mgu";
  const factProfile = catalog.universityFacts.find(
    (item) => item.universitySlug === slug,
  )!;
  const verified = related.filter(
    (program) => program.trust.status === "verified",
  ).length;
  const budgetKnown = related.filter(
    (program) => (program.budgetPlaces ?? 0) > 0,
  ).length;

  return (
    <div className={`university-profile ${styles.profile}`}>
      <div className="university-profile-shell">
        <div className="breadcrumbs">
          <Link href="/universities">Вузы России</Link>
          <span>/</span>
          <span>{university.shortName}</span>
        </div>

        <section
          className="university-profile-hero"
          aria-labelledby="university-title"
        >
          <div className="university-profile-copy">
            <div className={styles.identity}>
              <UniversityLogo university={university} size="hero" />
              <div className="university-profile-mark">
                <div className={styles.identityMetadata}>
                  <span>{university.city}</span>
                  <span>{universityTypeLabel(university)}</span>
                </div>
                {university.logoUrl ? (
                  <a
                    href={university.logoSourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Источник символики ↗
                  </a>
                ) : (
                  <span className="university-muted">
                    Логотип пока не получен
                  </span>
                )}
              </div>
            </div>
            <h1 id="university-title">{university.name}</h1>
            <p>{university.description}</p>
            <div className="hero-actions">
              {universityLink && (
                <a
                  className="button button-primary"
                  href={universityLink}
                  target="_blank"
                  rel="noreferrer"
                >
                  {admissionsUrl
                    ? "Приёмная комиссия ↗"
                    : "Официальный сайт ↗"}
                </a>
              )}
              {related.length > 0 && (
                <Link
                  className="button button-secondary"
                  href={`/programs?q=${encodeURIComponent(university.shortName)}`}
                >
                  Найти программу
                </Link>
              )}
            </div>
          </div>
          <aside className="university-facts-rail" aria-label="Ключевые факты">
            <p className={styles.railTitle} aria-hidden="true">
              Ключевые факты
            </p>
            {related.length === 0 ? (
              <>
                <div>
                  <span>Тип организации</span>
                  <strong>
                    {university.directory?.kind === "branch" ? "Филиал" : "Вуз"}
                  </strong>
                </div>
                <div>
                  <span>Форма собственности</span>
                  <strong>
                    {university.directory?.ownership === "private"
                      ? "Частная"
                      : "Государственная"}
                  </strong>
                </div>
                <div>
                  <span>Программы</span>
                  <strong>
                    {campaign
                      ? `${campaign.groups.length} групп приёма ${campaign.year}`
                      : offerings.length > 0
                        ? `${offerings.length} в перечне вуза`
                        : "Ещё не добавлены"}
                  </strong>
                </div>
              </>
            ) : (
              <>
                <div>
                  <span>Программ в каталоге</span>
                  <strong>{related.length}</strong>
                </div>
                <div>
                  <span>Полностью проверено</span>
                  <strong>{verified}</strong>
                </div>
                <div>
                  <span>С известным бюджетом</span>
                  <strong>{budgetKnown}</strong>
                </div>
                <div>
                  <span>Год основания</span>
                  <strong>{university.foundedYear ?? "—"}</strong>
                </div>
              </>
            )}
          </aside>
        </section>

        <nav className="university-profile-nav" aria-label="Разделы страницы">
          <span className={styles.indexLabel} aria-hidden="true">
            На странице
          </span>
          <a href="#overview">О вузе</a>
          {(directoryDetails?.faculties?.length ?? 0) > 0 && (
            <a href="#faculties">Факультеты и институты</a>
          )}
          <a href="#programs">Программы</a>
          {isMgu && <a href="#history">Баллы по годам</a>}
          {isMgu && <a href="#map">Карта</a>}
          <a href="#campus">Кампус и общежития</a>
          <a href="#military">Военный учебный центр</a>
          <a href="#contacts">Контакты</a>
        </nav>

        <section id="overview" className="university-overview-grid">
          <div>
            <h2>Главное для выбора</h2>
            <p className="editorial-lead">
              Мы отделяем сведения о самом вузе от параметров конкретной
              конкурсной группы. Проверяйте год, форму обучения и статус каждого
              значения в карточке программы.
            </p>
          </div>
          {university.faculties?.length || related.length > 0 ? (
            <div className="university-direction-list">
              <strong>Основные области</strong>
              <div>
                {(
                  university.faculties ??
                  [
                    ...new Set(related.flatMap((program) => program.tags)),
                  ].slice(0, 6)
                ).map((item) => (
                  <span key={item}>{item}</span>
                ))}
              </div>
            </div>
          ) : (
            <div className="university-direction-list">
              <strong>Сведения об организации</strong>
              <p>{university.directory?.authority}</p>
              <p>
                {campaign
                  ? `Условия приёма ${campaign.year} приведены ниже.`
                  : offerings.length > 0
                    ? "Перечень направлений и профилей приведён ниже."
                    : "Образовательные программы будут добавлены отдельно."}
              </p>
            </div>
          )}
          <aside className="university-source-card">
            <span>Источник профиля</span>
            <strong>
              {university.directory
                ? "Официальные сведения"
                : "Официальный сайт вуза"}
            </strong>
            <p>
              Факты не переносятся автоматически в условия отдельной программы.
            </p>
            {(university.factsSourceUrl ?? website) && (
              <a
                href={university.factsSourceUrl ?? website ?? undefined}
                target="_blank"
                rel="noreferrer"
              >
                Открыть источник ↗
              </a>
            )}
          </aside>
        </section>

        {university.directory && (
          <section className="university-directory-provenance">
            <h2>Официальные сведения</h2>
            <div className={styles.provenanceCopy}>
              <p>{university.directory.legalName}</p>
              <p>{university.directory.note}</p>
              <a
                href={university.directory.sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Источник сведений об организации ↗
              </a>
              <span>
                Проверено{" "}
                {new Date(university.directory.checkedAt).toLocaleDateString(
                  "ru-RU",
                )}
                . Период источника: {university.directory.sourceYear}.
              </span>
            </div>
          </section>
        )}

        {directoryDetails && (
          <UniversityVerifiedDetails details={directoryDetails} />
        )}

        {isMgu ? (
          <>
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
            <MguScoreArchive records={mguPassingScoreRecords} />
            <MguMap />
          </>
        ) : related.length === 0 && campaign ? (
          <div id="programs">
            <UniversityAdmissionCampaign campaign={campaign} />
            {offerings.length > 0 && <UniversityOfferings rows={offerings} />}
          </div>
        ) : related.length === 0 && offerings.length > 0 ? (
          <div id="programs">
            <UniversityOfferings rows={offerings} />
          </div>
        ) : related.length === 0 ? (
          <section id="programs" className="university-directory-empty">
            <h2>Программы ещё не добавлены</h2>
            <p>
              Карточка вуза уже доступна. Направления, места и условия
              поступления добавим после отдельной проверки.
            </p>
            {universityLink && (
              <a
                className="button button-secondary"
                href={universityLink}
                target="_blank"
                rel="noreferrer"
              >
                Посмотреть информацию у вуза ↗
              </a>
            )}
          </section>
        ) : slug === "hse" && hseResources ? (
          <>
            <HseProgramExplorer
              {...hseExplorerData(
                related,
                offerings,
                hseResources.masterTuition,
              )}
            />
            <HseScoreArchive data={hseScoreArchiveData(hseResources.archive)} />
            <HseCampusAdmissions data={hseResources.services} />
          </>
        ) : (
          <section id="programs" className="university-program-section">
            <div className="university-section-head">
              <div>
                <span className="overline">
                  {String(related.length).padStart(2, "0")} программ
                </span>
                <h2>Программы вуза</h2>
              </div>
              <Link href={`/match`} className="button button-primary">
                Проверить свои баллы
              </Link>
            </div>
            <div className="university-program-table">
              <div className="university-program-row university-program-head">
                <span>Программа</span>
                <span>Уровень</span>
                <span>Бюджет</span>
                <span>Стоимость</span>
                <span>Статус</span>
                <span />
              </div>
              {related.map((program) => (
                <div className="university-program-row" key={program.id}>
                  <div>
                    <b>{program.title}</b>
                    <small>
                      {program.code} · {program.form}
                    </small>
                  </div>
                  <span>{program.level}</span>
                  <span>{program.budgetPlaces ?? "—"}</span>
                  <span>{formatPrice(program.tuition)}</span>
                  <span className={`data-status ${program.trust.status}`}>
                    {DATA_STATUS_LABELS[program.trust.status]}
                  </span>
                  <Link
                    href={`/programs/${program.slug}`}
                    aria-label={`Открыть ${program.title}`}
                  >
                    →
                  </Link>
                </div>
              ))}
            </div>
          </section>
        )}

        {!isMgu &&
          (slug !== "hse" || !hseResources) &&
          related.length > 0 &&
          offerings.length > 0 && <UniversityOfferings rows={offerings} />}
        {!isMgu && related.length > 0 && campaign && (
          <UniversityAdmissionCampaign campaign={campaign} />
        )}

        {(directoryDetails?.admissionFacts?.length ?? 0) > 0 && (
          <UniversityAdmissionFacts facts={directoryDetails!.admissionFacts!} />
        )}

        <section className="university-practical-grid">
          <article id="campus">
            <h2>Общежития</h2>
            <strong>
              {isMgu
                ? "Дом студента МГУ"
                : directoryDetails?.fields.hostelInfo
                  ? directoryDetails.fields.hostelInfo.value
                  : university.dormitoriesCount
                    ? `${university.dormitoriesCount} корпусов`
                    : "Условия уточняются"}
            </strong>
            <p>
              {isMgu ? (
                mguDormitoryConditions.value
              ) : (
                <>
                  Наличие общежития у вуза не означает автоматического
                  предоставления места. Условия зависят от программы, категории
                  и конкурса.
                </>
              )}
            </p>
            {isMgu && <DataSourceLink field={mguDormitoryConditions} />}
            <a
              href={
                isMgu
                  ? "https://osk.msu.ru/d/1/faq/"
                  : (directoryDetails?.fields.hostelInfo?.sourceUrl ??
                    university.factsSourceUrl ??
                    website ??
                    undefined)
              }
              target="_blank"
              rel="noreferrer"
            >
              Проверить у вуза ↗
            </a>
          </article>
          <article id="military">
            <h2>Военный учебный центр</h2>
            <strong>
              {university.militaryCenter === true
                ? "Наличие подтверждено"
                : university.militaryCenter === false
                  ? "Нет"
                  : "Нет подтверждённых данных"}
            </strong>
            <p>
              Приём в ВУЦ проходит отдельно и зависит от формы обучения,
              здоровья и конкурсного отбора.
            </p>
            {university.militaryCenterSourceUrl ? (
              <a
                href={university.militaryCenterSourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Официальная страница ВУЦ ↗
              </a>
            ) : (
              <span className="university-muted">
                Источник ожидает проверки
              </span>
            )}
          </article>
          <article id="contacts">
            <h2>{admissionsUrl ? "Приёмная комиссия" : "Адрес и сайт"}</h2>
            <address>
              {factProfile.facts.address.value ??
                "Точный адрес пока не подтверждён"}
            </address>
            {!isMgu && (
              <>
                <DataSourceLink field={factProfile.facts.address} />
                <p>
                  {factProfile.facts.address.value
                    ? "Адрес организации из указанного источника. Перед поездкой уточните корпус и место приёма на сайте вуза."
                    : `Город: ${university.city}. Уточните адрес на официальном сайте.`}
                </p>
              </>
            )}
            {isMgu && (
              <>
                <DataSourceLink field={factProfile.facts.address} />
                <p>
                  Общий адрес университета. Контакты Центральной приёмной
                  комиссии:
                </p>
              </>
            )}
            {linkablePhones
              ? phones.map(({ label, dialNumber }) => (
                  <a href={`tel:${dialNumber}`} key={label}>
                    {label}
                  </a>
                ))
              : admissionsPhone && <p>{admissionsPhone}</p>}
            {emailHref ? (
              <a href={emailHref}>{admissionsEmail}</a>
            ) : (
              admissionsEmail && <p>{admissionsEmail}</p>
            )}
            {(isMgu || universityLink) && (
              <a
                href={
                  isMgu
                    ? "https://cpk.msu.ru/pk"
                    : (universityLink ?? undefined)
                }
                target="_blank"
                rel="noreferrer"
              >
                {admissionsUrl
                  ? "Официальный раздел поступления ↗"
                  : "Официальный сайт ↗"}
              </a>
            )}
          </article>
        </section>
        {isMgu && (
          <section className="mgu-section">
            <span className="overline">Документы и полезные ссылки</span>
            <h2>Подготовиться к поступлению</h2>
            <div className="mgu-resources">
              <a href="https://cpk.msu.ru/" target="_blank" rel="noreferrer">
                <strong>Кампания 2026 ↗</strong>
                <span>
                  Сроки, способы подачи документов и текущие объявления ЦПК
                </span>
              </a>
              <a
                href="https://cpk.msu.ru/files/2026/minimum.pdf"
                target="_blank"
                rel="noreferrer"
              >
                <strong>Минимальные баллы ↗</strong>
                <span>
                  Порог участия в конкурсе, особые требования факультетов и ДВИ
                </span>
              </a>
              <a
                href="https://cpk.msu.ru/legal"
                target="_blank"
                rel="noreferrer"
              >
                <strong>Официальные документы ↗</strong>
                <span>
                  Правила приёма, документы об образовании, архивы и стоимость
                </span>
              </a>
              <a
                href="https://cpk.msu.ru/entrance/2025"
                target="_blank"
                rel="noreferrer"
              >
                <strong>Задания ДВИ ↗</strong>
                <span>
                  Официальные варианты испытаний 2025 года для подготовки
                </span>
              </a>
            </div>
            <p className="mgu-note">
              План приёма и архив получены 27 августа 2026 года. Даты повторной
              проверки минимумов, стоимости, сроков обучения и контактов указаны
              у каждого значения вместе с источником. Неподтверждённые сведения
              отмечены отдельно. Данные до 2011 года в этот архив не внесены.
            </p>
          </section>
        )}
      </div>
    </div>
  );
}
