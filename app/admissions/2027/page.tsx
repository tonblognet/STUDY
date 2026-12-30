import { ranepaDeadlines, ranepaSources } from "@/lib/admissions/ranepa-2027";
import type { Metadata } from "next";
import Link from "next/link";
import { EgeMinimums } from "@/components/ege-minimums";
import { Hint } from "@/components/hint";
import {
  calendarPeriod,
  ege2027,
  examDate,
  examDays,
  periods,
} from "@/lib/admissions/ege-2027";
import { annualTuition, publishedExams } from "@/lib/admissions/next-intake";
import { formatNumber, plural, formatRoubles } from "@/lib/ui/format";
import { getCatalog } from "@/lib/catalog/server";
import {
  budgetTotal,
  collegePlansForYear,
  isInstitutionTotal,
} from "@/lib/colleges/admissions";
import { vocationalPlansForYear } from "@/lib/colleges/vocational-training";
import { gpsMasters } from "@/data-sources/universities/academy-gps/intake-2027";

export const metadata: Metadata = {
  title: "Приём 2027",
  description:
    "Расписание ЕГЭ 2027, минимальные баллы по предметам, сроки подачи документов и правила вузов.",
};

function duration(minutes: number) {
  const hours = Math.floor(minutes / 60);
  return [hours && hours + " ч", minutes % 60 && (minutes % 60) + " мин"]
    .filter(Boolean)
    .join(" ");
}

export default async function AdmissionYear({
  searchParams,
}: {
  searchParams: Promise<{ period?: string | string[] }>;
}) {
  const period = calendarPeriod((await searchParams).period);
  const colleges = collegePlansForYear(ege2027.year);
  const regions = Map.groupBy(colleges, ({ college }) => college.region);
  const regional = Array.from(regions).filter(
    ([, rows]) =>
      rows.length > 4 && rows.some(({ plan }) => isInstitutionTotal(plan)),
  );
  const vocational = vocationalPlansForYear(ege2027.year);
  const { programs, directoryDetails, universities } = await getCatalog();
  const masters = gpsMasters(programs);
  const rates = directoryDetails.flatMap((profile) => {
    const fees = annualTuition(profile, 2027);
    if (!fees.length) return [];
    const school = universities.find((u) => u.slug === profile.universitySlug);
    return school ? [{ school, fees }] : [];
  });
  const groups = programs.flatMap((program) =>
    program.nextIntake?.year === 2027 && program.nextIntake.places !== 0
      ? [{ program, intake: program.nextIntake }]
      : [],
  );
  const applicationDates = ranepaDeadlines();
  const academy = universities.find((row) => row.slug === "mdab");
  const profile = directoryDetails.find(
    (row) => row.universitySlug === academy?.slug,
  );
  const theology = profile?.intakeDates;
  const academyExams = publishedExams(profile);
  const source = ege2027.sources.calendar;
  return (
    <div className="shell">
      <header className="page-head">
        <h1>Приём 2027</h1>
        <nav className="cluster page-head__meta" aria-label="Приём 2027">
          <a href="#calendar">Расписание ЕГЭ</a>
          <a href="#minimums">Минимальные баллы</a>
          {(applicationDates.length > 0 ||
            groups.length > 0 ||
            !!academyExams.length ||
            rates.length > 0) && <a href="#universities">Условия вузов</a>}
          {!!colleges.length && <a href="#colleges">Колледжи</a>}
          <Link href="/programs#scout">Спросить Скаута</Link>
        </nav>
      </header>
      <div className="campaign-grid">
        <section id="calendar" aria-labelledby="calendar-title">
          <div className="section__head">
            <div className="with-hint">
              <h2 id="calendar-title">ЕГЭ 2027</h2>
              <Hint label="Как читать расписание">
                Если для предмета указаны две даты, смотри назначенный день в
                уведомлении. Для выпускников прошлых лет отметь «Резерв в июне».
                Участники каждого периода перечислены в пунктах 1.1–1.6 приказа.
              </Hint>
            </div>
            <span>Начало в {ege2027.startLocal} по местному времени</span>
          </div>
          <nav className="cluster" aria-label="Период ЕГЭ">
            {Object.entries(periods).map(([id, title]) => (
              <Link
                key={id}
                href={
                  id === "main"
                    ? "/admissions/2027"
                    : "/admissions/2027?period=" + id
                }
                scroll={false}
                className="chip"
                aria-current={period === id ? "page" : undefined}
              >
                {title}
              </Link>
            ))}
          </nav>
          <ul aria-label={periods[period]}>
            {examDays(period).map(([iso, exams]) => (
              <li className="campaign-day" key={iso}>
                <time dateTime={iso}>{examDate(iso)}</time>
                <ul className="stack stack--tight">
                  {exams.map((exam) => (
                    <li
                      className="campaign-exam"
                      key={exam.subject + exam.part}
                    >
                      <span>
                        {exam.subject}
                        {exam.part && ", " + exam.part}
                      </span>
                      <small>
                        {duration(exam.minutes)}
                        {exam.chineseMinutes && (
                          <>
                            <br />
                            китайский · {duration(exam.chineseMinutes)}
                          </>
                        )}
                      </small>
                    </li>
                  ))}
                </ul>
              </li>
            ))}
          </ul>
          <p className="page-head__meta">
            <a
              className="out"
              target="_blank"
              rel="noopener noreferrer"
              href={source.url}
            >
              Приказ {source.order} · ЕГЭ 2027
            </a>
          </p>
        </section>
        <EgeMinimums
          minimums={ege2027.minimums}
          sources={ege2027.sources}
          year={ege2027.year}
        />
      </div>
      {(applicationDates.length > 0 ||
        groups.length > 0 ||
        !!academyExams.length ||
        rates.length > 0) && (
        <section
          className="section"
          id="universities"
          aria-labelledby="universities-title"
        >
          <div className="section__head">
            <h2 id="universities-title">Условия вузов 2027</h2>
            {groups.length > 0 && (
              <div className="cluster">
                <Link href="/programs?year=2027">Программы 2027</Link>
                <Link href="/match?year=2027">Расчёт по ЕГЭ</Link>
              </div>
            )}
          </div>
          <ul className="ledger">
            {groups.map(({ program, intake }) => (
              <li className="ledger__row" key={program.slug}>
                <div>
                  <h3 className="ledger__title">
                    <Link
                      prefetch={false}
                      href={"/programs/" + program.slug + "#next-intake"}
                    >
                      {program.title}
                    </Link>
                  </h3>
                  <p className="ledger__sub">
                    {program.universityShort} · {program.code} · {program.form}{" "}
                    · {intake.funding === "paid" ? "Платное" : "Бюджет"}
                    {intake.places !== undefined &&
                      ` · ${intake.places} ${plural(intake.places, ["место", "места", "мест"])}`}
                  </p>
                </div>
                <div className="ledger__side">
                  <span>По ЕГЭ до {examDate(intake.applicationsClose)}</span>
                  <a
                    className="src"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={intake.source.url}
                  >
                    Правила 2027
                  </a>
                </div>
              </li>
            ))}
            {applicationDates.map((row) => (
              <li key={row.title} className="ledger__row">
                <div>
                  <h3 className="ledger__title">
                    <Link href="/universities/ranepa#admission-2027">
                      РАНХиГС · {row.title}
                    </Link>
                  </h3>
                  <p className="ledger__sub">
                    Бакалавриат и специалитет. {row.documents}
                  </p>
                </div>
                <div className="ledger__side">
                  <a
                    className="src"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={ranepaSources.dates.sourceUrl}
                  >
                    Сроки приёма 2027
                  </a>
                </div>
              </li>
            ))}
            {masters.map((row) => (
              <li className="ledger__row" key={row.code}>
                <div>
                  <h3 className="ledger__title">
                    {row.code} · {row.profile}
                  </h3>
                  <p className="ledger__sub">
                    Академия ГПС МЧС · Магистратура · {row.form} · 2,5 года ·
                    Платное
                  </p>
                  <p className="ledger__sub">
                    {row.exam} · до {row.maximum} баллов
                  </p>
                </div>
                <div className="ledger__side">
                  <span>
                    Документы с {examDate(row.applicationsOpen)} по{" "}
                    {examDate(row.applicationsClose)}
                  </span>
                  <a
                    className="src"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={row.source.url}
                  >
                    Правила {row.year} · с. 27–34
                  </a>
                </div>
              </li>
            ))}
            {academy && theology && !!academyExams.length && (
              <li className="ledger__row">
                <div>
                  <h3 className="ledger__title">
                    <Link
                      href={
                        "/universities/" + academy.slug + "#admission-results"
                      }
                    >
                      {theology.program}
                    </Link>
                  </h3>
                  <p className="ledger__sub">
                    {academy.shortName} · {theology.form}
                  </p>
                  <p className="ledger__sub">
                    Испытания с {examDate(theology.examsFrom)} по{" "}
                    {examDate(theology.examsTo)} · резерв{" "}
                    {examDate(theology.reserve)}
                  </p>
                  {academyExams.map((fact) => (
                    <p className="ledger__sub" key={fact.id}>
                      {fact.label} · от {fact.value}
                    </p>
                  ))}
                </div>
                <div className="ledger__side">
                  <span>
                    Документы с {examDate(theology.open)} по{" "}
                    {examDate(theology.close)}
                  </span>
                  <a
                    className="src"
                    target="_blank"
                    rel="noopener noreferrer"
                    href={theology.sourceUrl}
                  >
                    Правила 2027 · с. 4, 9
                  </a>
                </div>
              </li>
            )}
          </ul>
          {rates.map(({ school, fees }) => (
            <details
              className="fold"
              key={school.slug}
              id={"fees-" + school.slug}
            >
              <summary className="fold__head">
                {school.shortName} · Стоимость обучения в 2027/28 году
                <span className="fold__aside">{fees.length}</span>
              </summary>
              <ul className="fold__body bullets">
                {fees.map((fee) => (
                  <li key={fee.id}>
                    {[fee.stage, fee.code, fee.label, fee.form, fee.campus]
                      .filter(Boolean)
                      .join(" · ")}{" "}
                    <a
                      className="out"
                      target="_blank"
                      rel="noopener noreferrer"
                      href={fee.source.url}
                    >
                      {formatRoubles(fee.value)} за год · {fee.year}
                    </a>
                  </li>
                ))}
              </ul>
            </details>
          ))}
        </section>
      )}
      {!!colleges.length && (
        <section
          className="section"
          id="colleges"
          aria-labelledby="colleges-title"
        >
          <div className="section__head">
            <h2 id="colleges-title">Колледжи 2027</h2>
            <Link href="/colleges?year=2027">Подбор по классу</Link>
          </div>
          <ul className="ledger">
            {regional.map(([region, rows]) => {
              const plans = rows.flatMap(({ plan }) => plan.groups);
              const sources = [
                ...new Set(
                  rows.map(({ plan }) => plan.source.url.split("#")[0]),
                ),
              ];
              return (
                <li className="ledger__row" key={region}>
                  <div>
                    <h3 className="ledger__title">
                      <Link
                        href={
                          "/colleges?" +
                          new URLSearchParams({ region, year: "2027" })
                        }
                      >
                        {region} · {rows.length}{" "}
                        {plural(rows.length, [
                          "колледж",
                          "колледжа",
                          "колледжей",
                        ])}
                      </Link>
                    </h3>
                    {([9, 11, null] as const).map((grade) => {
                      const count = budgetTotal(
                        plans.filter(
                          (g) =>
                            g.afterGrade === grade && g.budgetPlaces !== null,
                        ),
                      );
                      return (
                        count !== null && (
                          <p key={grade ?? "all"} className="ledger__sub">
                            {grade
                              ? "После " + grade + " класса"
                              : "Без деления по классам и площадкам"}{" "}
                            · мест на бюджете {formatNumber(count)} по
                            проверенным группам
                          </p>
                        )
                      );
                    })}
                  </div>
                  <div className="ledger__side">
                    {sources.map((url) => (
                      <a
                        key={url}
                        className="src"
                        target="_blank"
                        rel="noopener noreferrer"
                        href={url}
                      >
                        {new URL(url).hostname} · 2027
                      </a>
                    ))}
                  </div>
                </li>
              );
            })}
            {colleges
              .filter(
                ({ college }) =>
                  !regional.some(([region]) => college.region === region),
              )
              .map(({ college, plan }) => (
                <li className="ledger__row" key={college.slug}>
                  <div>
                    <h3 className="ledger__title">
                      <Link
                        prefetch={false}
                        href={
                          "/colleges/" + college.slug + "?year=2027#admissions"
                        }
                      >
                        {college.name}
                      </Link>
                    </h3>
                    {([9, 11] as const).map((grade) => {
                      const count = budgetTotal(
                        plan.groups.filter(
                          (group) =>
                            group.afterGrade === grade &&
                            group.budgetPlaces !== null,
                        ),
                      );
                      return (
                        count !== null && (
                          <p className="ledger__sub" key={grade}>
                            После {grade} класса · мест на бюджете {count} по
                            проверенным группам
                          </p>
                        )
                      );
                    })}
                  </div>
                  <div className="ledger__side">
                    <span>
                      {college.slug === "college-110820"
                        ? "Москва и Московская область"
                        : plan.groups.some((g) => g.campus)
                          ? college.region
                          : (college.city ?? college.region)}
                    </span>
                    <a
                      className="src"
                      target="_blank"
                      rel="noopener noreferrer"
                      href={plan.source.url}
                    >
                      План приёма 2027
                    </a>
                  </div>
                </li>
              ))}
          </ul>
        </section>
      )}
      {vocational.length > 0 && (
        <section
          className="section"
          id="vocational"
          aria-labelledby="vocational-heading"
        >
          <div className="section__head">
            <h2 id="vocational-heading">
              Адаптированные программы профессионального обучения
            </h2>
          </div>
          <ul className="ledger">
            {vocational.map(({ college, plan }) => (
              <li className="ledger__row" key={college.slug}>
                <h3 className="ledger__title">
                  <Link
                    prefetch={false}
                    href={
                      "/colleges/" +
                      college.slug +
                      "?year=" +
                      plan.year +
                      "#vocational"
                    }
                  >
                    {college.name}
                  </Link>
                </h3>
                <div className="ledger__side">
                  <a
                    className="src"
                    href={plan.source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    План приёма {plan.year}
                  </a>
                </div>
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}
