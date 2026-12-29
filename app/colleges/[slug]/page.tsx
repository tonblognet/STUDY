import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  branchesByHead,
  getCollege,
  historicalNotice,
  ownershipLabels,
  safeWebsite,
} from "@/lib/colleges/directory";
import {
  getCollegeAdmissions,
  getCollegeAdmissionYears,
  hasCollegeIntake,
  type CollegeAdmissions,
} from "@/lib/colleges/admissions";
import { getCollegeProfile } from "@/lib/colleges/profiles";
import { getCollegeVocationalTraining } from "@/lib/colleges/vocational-training";
import { officialWebsite } from "@/lib/website-health";
import {
  formatDate,
  formatNumber,
  formatRoubles,
  plural,
  sourceHost,
} from "@/lib/ui/format";
import { SourceLine } from "@/components/source-line";
import { Hint } from "@/components/hint";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
};

function durationLabel(months: number) {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  return [
    years && `${years} ${plural(years, ["год", "года", "лет"])}`,
    rest && `${rest} мес.`,
  ]
    .filter(Boolean)
    .join(" ");
}

function placesLabel(count: number, kind: "budget" | "contract" | "nonbudget") {
  if (kind === "contract") {
    return plural(count, [
      "место по договору",
      "места по договору",
      "мест по договору",
    ]);
  }
  return kind === "budget"
    ? plural(count, ["бюджетное место", "бюджетных места", "бюджетных мест"])
    : plural(count, [
        "внебюджетное место",
        "внебюджетных места",
        "внебюджетных мест",
      ]);
}

function Admissions({ data }: { data: CollegeAdmissions }) {
  const { plan, history } = data;
  return (
    <section
      id="admissions"
      className="section"
      aria-labelledby="college-admissions"
    >
      <div className="section__head">
        <div>
          <div className="with-hint">
            <h2 id="college-admissions">
              Приём {plan.year}
              <span className="section__count">{plan.groups.length}</span>
            </h2>
            {plan.note && <Hint label="О плане приёма">{plan.note}</Hint>}
          </div>
          {plan.additionalSources?.map((source) => (
            <SourceLine
              key={source.url}
              year={plan.year}
              url={source.url}
              label={source.section}
              checkedAt={source.checkedAt}
            />
          ))}
        </div>
      </div>
      {history && (
        <details className="fold">
          <summary className="fold__head">
            Проходные баллы на бюджет по годам
          </summary>
          <div className="fold__body">
            <ul className="ledger">
              {history.groups.map(({ code, title, afterGrade, scores }) => (
                <li className="ledger__row" key={`${code}-${afterGrade}`}>
                  <div className="stack stack--tight">
                    <h3 className="ledger__title">{title}</h3>
                    <p className="ledger__meta">
                      <b>{code}</b>
                      {afterGrade && <span>После {afterGrade} класса</span>}
                    </p>
                  </div>
                  <div className="stack stack--tight">
                    <p className="ledger__nums">
                      {scores.map(({ year, value }) => (
                        <span className="ledger__num" key={year}>
                          {year} <b>{value.toFixed(2).replace(".", ",")}</b>
                        </span>
                      ))}
                    </p>
                    <div className="ledger__side">
                      <SourceLine
                        label="Статистика приёма"
                        url={history.source.url}
                        checkedAt={history.source.checkedAt}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </div>
        </details>
      )}
      <ul className="ledger">
        {plan.groups.map((group) => (
          <li
            className="ledger__row"
            key={JSON.stringify([
              group.code,
              group.form,
              group.afterGrade,
              group.campus,
              group.profile,
            ])}
          >
            <div className="stack stack--tight">
              <h3 className="ledger__title">
                {group.title}
                {group.profile && ` · ${group.profile}`}
                {group.campus && ` · ${group.campus}`}
              </h3>
              <p className="ledger__meta">
                <b>{group.code}</b>
                {group.afterGrade && (
                  <span>После {group.afterGrade} класса</span>
                )}
                <span>{group.form}</span>
                {group.durationMonths !== null && (
                  <span>{durationLabel(group.durationMonths)}</span>
                )}
              </p>
              {group.qualification && (
                <p className="ledger__sub">{group.qualification}</p>
              )}
              {group.note && <p className="ledger__sub">{group.note}</p>}
              {group.selection && (
                <p className="ledger__sub">{group.selection}</p>
              )}
            </div>
            <div className="stack stack--tight">
              <p className="ledger__nums">
                {group.budgetPlaces !== null && (
                  <span className="ledger__num">
                    <b className="mark">{formatNumber(group.budgetPlaces)}</b>{" "}
                    {placesLabel(group.budgetPlaces, "budget")}
                  </span>
                )}
                {group.nonBudgetPlaces !== null && (
                  <span className="ledger__num">
                    <b>{formatNumber(group.nonBudgetPlaces)}</b>{" "}
                    {placesLabel(group.nonBudgetPlaces, plan.nonBudgetKind)}
                  </span>
                )}
                {group.tuitionRoubles !== null && (
                  <span className="ledger__num">
                    <b>{formatRoubles(group.tuitionRoubles)}</b>{" "}
                    {plan.tuitionPeriod === "year" ? "в год" : "за 1-й год"}
                  </span>
                )}
              </p>
              {group.enrollmentDate && (
                <p className="ledger__side">
                  Зачисление {formatDate(group.enrollmentDate)}
                </p>
              )}
              <div className="ledger__side">
                <SourceLine
                  year={plan.year}
                  label="план приёма"
                  url={plan.source.url}
                  checkedAt={plan.source.checkedAt}
                />
              </div>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const college = getCollege((await params).slug);
  return college ? { title: college.name, description: college.legalName } : {};
}

export default async function CollegePage({ params, searchParams }: Props) {
  const college = getCollege((await params).slug);
  if (!college) notFound();

  // A re-registered domain is never shown as the college site.
  const website = safeWebsite(officialWebsite(college));
  const branches = branchesByHead.get(college.slug) ?? [];
  const profile = getCollegeProfile(college.slug);
  const contacts = [
    { label: "Телефон", fact: profile?.contacts.telephone },
    { label: "Электронная почта", fact: profile?.contacts.email },
  ].filter((item) => item.fact);
  const programs = profile?.programs ?? [];
  const { year, grade } = await searchParams;
  const after = grade === "9" ? 9 : grade === "11" ? 11 : undefined;
  const vocational =
    after ||
    (year !== undefined && (typeof year !== "string" || !/^20\d\d$/.test(year)))
      ? undefined
      : getCollegeVocationalTraining(
          college.slug,
          year === undefined ? undefined : Number(year),
        );
  const years = getCollegeAdmissionYears(college.slug).filter((y) =>
    hasCollegeIntake(college.slug, y, after),
  );
  const selected =
    year === undefined ? years[0] : years.find((y) => String(y) === year);
  const entry =
    selected === undefined
      ? undefined
      : getCollegeAdmissions(college.slug, selected);
  const admissions =
    entry && after
      ? {
          ...entry,
          plan: {
            ...entry.plan,
            groups: entry.plan.groups.filter((g) => g.afterGrade === after),
          },
          history: entry.history?.groups.some((g) => g.afterGrade === after)
            ? {
                ...entry.history,
                groups: entry.history.groups.filter(
                  (g) => g.afterGrade === after,
                ),
              }
            : null,
        }
      : entry;
  const programList = programs.length > 0 && (
    <section
      id="programs"
      className="section"
      aria-labelledby="college-programs"
    >
      <div className="section__head">
        <div>
          <div className="with-hint">
            <h2 id="college-programs">
              Специальности
              <span className="section__count">{programs.length}</span>
            </h2>
            <Hint label="О перечне">Перечень программ с сайта колледжа.</Hint>
          </div>
        </div>
      </div>
      <ul className="ledger">
        {programs.map((program) => (
          <li
            className="ledger__row"
            key={JSON.stringify([
              program.code,
              program.title,
              program.profile,
              program.forms,
            ])}
          >
            <div className="stack stack--tight">
              <h3 className="ledger__title">{program.title}</h3>
              {program.profile && (
                <p className="ledger__sub">{program.profile}</p>
              )}
              <p className="ledger__meta">
                <b>{program.code}</b>
                {program.forms && <span>Форма обучения: {program.forms}</span>}
              </p>
            </div>
            <p className="ledger__side src">
              <span>
                {program.sourceYear ? `${program.sourceYear} год, ` : ""}
                <a href={program.sourceUrl} target="_blank" rel="noreferrer">
                  {sourceHost(program.sourceUrl) ?? "источник программы"}
                </a>
                , проверено {formatDate(program.checkedAt)}
              </span>
            </p>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <>
      <header className="passport">
        <div className="shell">
          <ol className="crumbs">
            <li>
              <Link href="/colleges">Колледжи</Link>
            </li>
            <li>{college.region}</li>
          </ol>
          <p className="passport__kind">
            <span>
              {college.kind === "branch" ? "Филиал колледжа" : "Колледж"}
            </span>
            {college.city && <span>{college.city}</span>}
            <span>{ownershipLabels[college.ownership]}</span>
          </p>
          <h1
            className={
              college.name.length > 60
                ? "passport__title passport__title--long"
                : "passport__title"
            }
          >
            {college.name}
          </h1>
          {college.legalName !== college.name && (
            <p className="passport__lead">{college.legalName}</p>
          )}
          {(website || admissions) && (
            <div className="passport__actions">
              {admissions && (
                <a className="btn btn--mark" href="#admissions">
                  Приём {admissions.plan.year}
                </a>
              )}
              {website && (
                <a
                  className="btn out"
                  href={website}
                  target="_blank"
                  rel="noreferrer"
                >
                  Сайт колледжа
                </a>
              )}
            </div>
          )}
          {(college.studentsAsPublished !== null ||
            programs.length > 0 ||
            branches.length > 0) && (
            <dl className="facts passport__facts">
              {programs.length > 0 && (
                <div className="fact">
                  <dt className="fact__label">специальностей</dt>
                  <dd className="fact__value">
                    {formatNumber(programs.length)}
                  </dd>
                </div>
              )}
              {college.studentsAsPublished !== null && (
                <div className="fact">
                  <dt className="fact__label">студентов</dt>
                  <dd className="fact__value">
                    {formatNumber(college.studentsAsPublished)}
                  </dd>
                  <dd className="fact__note">
                    мониторинг СПО, {college.directory.sourceYear} год
                  </dd>
                </div>
              )}
              {branches.length > 0 && (
                <div className="fact">
                  <dt className="fact__label">филиалов</dt>
                  <dd className="fact__value">{branches.length}</dd>
                  <dd className="fact__note">
                    мониторинг СПО, {college.directory.sourceYear} год
                  </dd>
                </div>
              )}
            </dl>
          )}
        </div>
      </header>

      <div className="shell">
        {!admissions && programList}
        <section className="section" aria-labelledby="directory-title">
          <div className="section__head">
            <div>
              <div className="with-hint">
                <h2 id="directory-title">Сведения о колледже</h2>
                <Hint label="О сведениях">{historicalNotice}</Hint>
              </div>
            </div>
            <a
              className="out"
              href={college.directory.sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              Карточка в мониторинге СПО 2025
            </a>
          </div>
          <dl className="spec">
            {college.address && (
              <div className="spec__row">
                <dt className="spec__key">Адрес</dt>
                <dd className="spec__val">
                  <address>{college.address}</address>
                </dd>
              </div>
            )}
            {website && (
              <div className="spec__row">
                <dt className="spec__key">Сайт</dt>
                <dd className="spec__val">
                  <a href={website} target="_blank" rel="noreferrer">
                    {website.replace(/^https?:\/\//i, "").replace(/\/$/, "")}
                  </a>
                </dd>
              </div>
            )}
            {college.founder && (
              <div className="spec__row">
                <dt className="spec__key">Учредитель</dt>
                <dd className="spec__val">{college.founder}</dd>
              </div>
            )}
            <div className="spec__row">
              <dt className="spec__key">Форма собственности</dt>
              <dd className="spec__val">
                {ownershipLabels[college.ownership]}
              </dd>
            </div>
            {contacts.map(({ label, fact }) => (
              <div className="spec__row" key={label}>
                <dt className="spec__key">{label}</dt>
                <dd className="spec__val stack stack--tight">
                  <span>{fact!.value}</span>
                  <span className="src">
                    <a href={fact!.sourceUrl} target="_blank" rel="noreferrer">
                      {sourceHost(fact!.sourceUrl) ?? "источник"}
                    </a>
                    , проверено {formatDate(fact!.checkedAt)}
                  </span>
                </dd>
              </div>
            ))}
          </dl>
        </section>

        {(years.length > 1 ||
          (years.length > 0 && !admissions) ||
          (after && getCollegeAdmissionYears(college.slug).length > 0)) && (
          <nav className="chips" aria-label="Год приёма">
            {years.map((y) => (
              <Link
                className={selected === y ? "chip chip--on" : "chip"}
                aria-current={selected === y ? "page" : undefined}
                key={y}
                href={`?year=${y}${after ? "&grade=" + after : ""}#admissions`}
              >
                {y}
              </Link>
            ))}
            {after && (
              <Link
                className="chip"
                href={
                  selected
                    ? `?year=${selected}#admissions`
                    : `/colleges/${college.slug}#admissions`
                }
              >
                Все классы
              </Link>
            )}
          </nav>
        )}
        {admissions && (
          <>
            <Admissions data={admissions} />
            {programList}
          </>
        )}

        {vocational && (
          <section
            className="section"
            id="vocational"
            aria-labelledby="vocational-title"
          >
            <div className="section__head">
              <h2 id="vocational-title">
                Адаптированные программы профессионального обучения ·{" "}
                {vocational.year}
              </h2>
            </div>
            <ul className="ledger">
              {vocational.groups.map((group) => (
                <li
                  className="ledger__row"
                  key={JSON.stringify([
                    group.code,
                    group.campus,
                    group.branchSlug,
                  ])}
                >
                  <div className="stack stack--tight">
                    <h3 className="ledger__title">{group.title}</h3>
                    <p className="ledger__meta">
                      <b>{group.code}</b>
                      <span>{group.campus}</span>
                      {group.form && <span>{group.form}</span>}
                      <span>{durationLabel(group.durationMonths)}</span>
                    </p>
                    {group.requirement && (
                      <p className="ledger__sub">{group.requirement}</p>
                    )}
                  </div>
                  <div className="stack stack--tight">
                    <p className="ledger__nums">
                      <span className="ledger__num">
                        <b className="mark">
                          {formatNumber(group.budgetPlaces)}
                        </b>{" "}
                        {placesLabel(group.budgetPlaces, "budget")}
                      </span>
                    </p>
                    <div className="ledger__side">
                      <SourceLine
                        year={vocational.year}
                        label="план приёма"
                        url={vocational.source.url}
                        checkedAt={vocational.source.checkedAt}
                      />
                    </div>
                  </div>
                </li>
              ))}
            </ul>
          </section>
        )}

        {branches.length > 0 && (
          <section className="section" aria-labelledby="branches-title">
            <div className="section__head">
              <h2 id="branches-title">
                Филиалы
                <span className="section__count">{branches.length}</span>
              </h2>
            </div>
            <ul className="columns-list">
              {branches.map((branch) => (
                <li key={branch.slug}>
                  <strong>{branch.name}</strong>
                  {branch.address && (
                    <p className="ledger__note">{branch.address}</p>
                  )}
                  <p className="src">
                    <a
                      href={branch.directory.sourceUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Источник
                    </a>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}
      </div>
    </>
  );
}
