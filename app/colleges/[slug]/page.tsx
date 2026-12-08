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
import { getCollegeProfile } from "@/lib/colleges/profiles";
import { formatDate, formatNumber, sourceHost } from "@/lib/ui/format";

type Props = { params: Promise<{ slug: string }> };

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const college = getCollege((await params).slug);
  return college ? { title: college.name, description: college.legalName } : {};
}

export default async function CollegePage({ params }: Props) {
  const college = getCollege((await params).slug);
  if (!college) notFound();

  const website = safeWebsite(college.website);
  const branches = branchesByHead.get(college.slug) ?? [];
  const profile = getCollegeProfile(college.slug);
  const contacts = [
    { label: "Телефон", fact: profile?.contacts.telephone },
    { label: "Электронная почта", fact: profile?.contacts.email },
  ].filter((item) => item.fact);
  const programs = profile?.programs ?? [];
  const missing = [
    !programs.length ? "перечень специальностей с сайта колледжа" : null,
    !contacts.length ? "телефон и почта приёмной комиссии" : null,
    "условия приёма, места и стоимость",
  ].filter((item): item is string => Boolean(item));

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
          {website && (
            <div className="passport__actions">
              <a
                className="btn out"
                href={website}
                target="_blank"
                rel="noreferrer"
              >
                Сайт по данным мониторинга
              </a>
            </div>
          )}
          {(college.studentsAsPublished !== null ||
            programs.length > 0 ||
            branches.length > 0) && (
            <dl className="facts passport__facts">
              {programs.length > 0 && (
                <div className="fact">
                  <dt className="fact__label">специальностей и профессий</dt>
                  <dd className="fact__value">
                    <span className="mark">
                      {formatNumber(programs.length)}
                    </span>
                  </dd>
                  <dd className="fact__note">по сайту колледжа</dd>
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
        {programs.length > 0 && (
          <section
            id="programs"
            className="section"
            aria-labelledby="college-programs"
          >
            <div className="section__head">
              <div>
                <h2 id="college-programs">
                  Профессии и специальности СПО
                  <span className="section__count">{programs.length}</span>
                </h2>
                <p className="section__lead">
                  Перечень образовательных программ с сайта колледжа. Условия и
                  наличие текущего приёма уточняйте в приёмной комиссии.
                </p>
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
                      {program.forms && (
                        <span>Форма обучения: {program.forms}</span>
                      )}
                    </p>
                  </div>
                  <p className="ledger__side src">
                    <span>
                      {program.sourceYear ? `${program.sourceYear} год, ` : ""}
                      <a
                        href={program.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {sourceHost(program.sourceUrl) ?? "источник программы"}
                      </a>
                      , проверено {formatDate(program.checkedAt)}
                    </span>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="section" aria-labelledby="directory-title">
          <div className="section__head">
            <div>
              <h2 id="directory-title">Сведения о колледже</h2>
              <p className="section__lead">{historicalNotice}</p>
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
                <dt className="spec__key">Сайт по данным мониторинга</dt>
                <dd className="spec__val">
                  <a href={website} target="_blank" rel="noreferrer">
                    {college.website
                      ?.replace(/^https?:\/\//i, "")
                      .replace(/\/$/, "")}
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
                    Контакты с сайта колледжа:{" "}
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

        {branches.length > 0 && (
          <section className="section" aria-labelledby="branches-title">
            <div className="section__head">
              <h2 id="branches-title">
                Филиалы по данным мониторинга 2025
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
                      Источник сведений о филиале
                    </a>
                  </p>
                </li>
              ))}
            </ul>
          </section>
        )}

        <section className="section" aria-labelledby="college-missing">
          <div className="note">
            <h2 id="college-missing" className="note__title">
              Чего в карточке пока нет
            </h2>
            <p>
              {missing.join(", ")}. Мы добавляем сведения только с официального
              сайта колледжа и не заполняем пробелы догадками.
            </p>
          </div>
        </section>
      </div>
    </>
  );
}
