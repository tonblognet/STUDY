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
import styles from "../colleges.module.css";

type Props = { params: Promise<{ slug: string }> };
const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "long",
  timeZone: "Europe/Moscow",
});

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
  ];
  return (
    <div className={`container ${styles.page} ${styles.detail}`}>
      <Link href="/colleges" className={styles.back}>
        ← Все колледжи
      </Link>
      <header className={styles.hero}>
        <p className={styles.location}>
          {[college.city, college.region].filter(Boolean).join(" · ")}
        </p>
        <h1>{college.name}</h1>
        {college.legalName !== college.name && <p>{college.legalName}</p>}
      </header>

      <section className={styles.panel} aria-labelledby="directory-title">
        <h2 id="directory-title">Сведения о колледже</h2>
        <p className={styles.notice}>{historicalNotice}</p>
        <dl className={styles.facts}>
          <div>
            <dt>Адрес</dt>
            <dd>{college.address || "Не указан"}</dd>
          </div>
          <div>
            <dt>Сайт по данным мониторинга</dt>
            <dd>
              {website ? (
                <a href={website}>
                  {college.website
                    ?.replace(/^https?:\/\//i, "")
                    .replace(/\/$/, "")}
                </a>
              ) : (
                "Не указан"
              )}
            </dd>
          </div>
          <div>
            <dt>Учредитель</dt>
            <dd>{college.founder || "Не указан"}</dd>
          </div>
          <div>
            <dt>Форма собственности</dt>
            <dd>{ownershipLabels[college.ownership]}</dd>
          </div>
          <div>
            <dt>Численность студентов</dt>
            <dd>
              {college.studentsAsPublished?.toLocaleString("ru-RU") ??
                "Нет данных"}
            </dd>
          </div>
        </dl>
        <p>
          <a href={college.directory.sourceUrl}>
            Карточка в мониторинге СПО 2025
          </a>
        </p>
      </section>

      {branches.length > 0 && (
        <section className={styles.panel} aria-labelledby="branches-title">
          <h2 id="branches-title">Филиалы по данным мониторинга 2025</h2>
          <ul className={styles.rows}>
            {branches.map((branch) => (
              <li key={branch.slug}>
                <h3>{branch.name}</h3>
                <p>{branch.address || "Адрес не указан"}</p>
                <a href={branch.directory.sourceUrl}>
                  Источник сведений о филиале
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className={styles.panel} aria-labelledby="contacts-title">
        <h2 id="contacts-title">Контакты с сайта колледжа</h2>
        <dl className={styles.facts}>
          {contacts.map(({ label, fact }) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>
                {fact ? (
                  <>
                    {fact.value}
                    <small>
                      <a href={fact.sourceUrl}>Источник</a> · проверен{" "}
                      {dateFormat.format(new Date(fact.checkedAt))}
                    </small>
                  </>
                ) : (
                  "Нет подтверждённых сведений"
                )}
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <section className={styles.panel} aria-labelledby="college-programs">
        <h2 id="college-programs">Профессии и специальности СПО</h2>
        {profile?.programs.length ? (
          <>
            <p className={styles.notice}>
              Перечень образовательных программ с сайта колледжа. Условия и
              наличие текущего приёма уточняйте в приёмной комиссии.
            </p>
            <ul className={styles.rows}>
              {profile.programs.map((program) => (
                <li
                  key={JSON.stringify([
                    program.code,
                    program.title,
                    program.profile,
                    program.forms,
                  ])}
                >
                  <p className={styles.location}>{program.code}</p>
                  <h3>{program.title}</h3>
                  {program.profile && <p>{program.profile}</p>}
                  <p>
                    {program.forms
                      ? `Форма обучения · ${program.forms}`
                      : "Форма обучения не указана"}
                  </p>
                  <small>
                    <a href={program.sourceUrl}>Источник программы</a> ·
                    проверен {dateFormat.format(new Date(program.checkedAt))}
                  </small>
                </li>
              ))}
            </ul>
          </>
        ) : (
          <p>Перечень программ по официальному сайту пока не подтверждён.</p>
        )}
      </section>
    </div>
  );
}
