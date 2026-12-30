"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";
import {
  calculateCompleteness,
  isReviewed,
} from "@/lib/admissions/completeness";
import { ELIGIBILITY_LABELS, MATCH_LABELS } from "@/lib/admissions/constants";
import { matchProgram } from "@/lib/admissions/matching";
import { scoreHistory } from "@/lib/admissions/score-history";
import { noIntake } from "@/lib/admissions/exams";
import { updateScoreInput } from "@/lib/admissions/score-input";
import type {
  Funding,
  HistoricalPoint,
  ScoreSet,
} from "@/lib/admissions/types";
import type { Program } from "@/lib/data";
import { formatDate, formatNumber, formatRoubles } from "@/lib/ui/format";
import { AdditionalExamInputs } from "./additional-exam-inputs";
import { UpcomingIntake } from "./upcoming-intake";
import { DataSourceLink, hasSourcedValue, SourcedMetric } from "./data-status";
import { FundingSelect } from "./funding-select";
import { ForeignLanguageSelect } from "./foreign-language-select";
import { HistoryChart } from "./history-chart";
import { MatchExplanation } from "./match-explanation";
import { ProgramContacts } from "./program-contacts";
import { ProgramRequirement } from "./program-requirement";
import { SavedProgramActions } from "./saved-program-actions";
import { DirectionBookmark } from "./bookmarks";
import { Hint } from "@/components/hint";
import { Icon } from "@/components/icon";

const fitTone = {
  high: "panel fit fit--high",
  competitive: "panel fit fit--competitive",
  ambitious: "panel fit fit--ambitious",
  insufficient: "panel fit",
} as const;

function latest(points: HistoricalPoint[]): HistoricalPoint | undefined {
  return points
    .filter((point) => point.value !== null)
    .sort((a, b) => b.year - a.year)[0];
}

/** Последний опубликованный проходной балл в шапке программы. */
function ScoreFact({
  label,
  point,
  tone,
}: {
  label: string;
  point?: HistoricalPoint;
  tone: "budget" | "paid";
}) {
  if (!point || point.value === null) return null;
  return (
    <div className="fact">
      <dt className="fact__label">{label}</dt>
      <dd className="fact__value">
        <span className={`mark mark--${tone}`}>
          {formatNumber(point.value)}
        </span>
      </dd>
      <dd>
        <DataSourceLink field={point} compact />
      </dd>
    </div>
  );
}

export function ProgramDecisionPage({
  program,
  occupancy,
}: {
  program: Program;
  occupancy?: ReactNode;
}) {
  const [funding, setFunding] = useState<Funding>(
    noIntake(program.budgetPlacesValue, program.trust.dataYear) &&
      program.paidPlaces
      ? "paid"
      : "budget",
  );
  const [foreignLanguage, setLanguage] = useState<string>();
  const [scores, setScores] = useState<Record<string, number>>({});
  const [achievements, setAchievements] = useState(0);
  const [additionalExamScores, setAdditionalExamScores] = useState<
    Record<string, number>
  >({});
  const profile: ScoreSet = {
    id: "program-check",
    name: "Проверка программы",
    scores,
    foreignLanguage,
    individualAchievements: achievements,
    additionalExamScores,
    updatedAt: new Date().toISOString(),
  };
  const match = matchProgram(program, profile, funding);
  const trustGaps = calculateCompleteness(program).missing;
  const touched =
    Object.keys(scores).length > 0 ||
    Object.keys(additionalExamScores).length > 0;
  const budgetHistory = scoreHistory(program, "budget");
  const paidHistory = scoreHistory(program, "paid");
  const distinctSubjects = [
    ...new Set(
      program.examRequirements.flatMap((requirement) => requirement.subjects),
    ),
  ];
  const quotaFields = [
    ["Общий конкурс", program.quotas.general],
    ["Особая квота", program.quotas.special],
    ["Отдельная квота", program.quotas.separate],
    ["Целевой приём", program.quotas.target],
  ] as const;
  const hasQuotas =
    quotaFields.some(([, field]) => hasSourcedValue(field)) ||
    hasSourcedValue(program.hostel) ||
    hasSourcedValue(program.militaryCenter);
  const known = (points: HistoricalPoint[]) =>
    points.filter((point) => point.value !== null).length;
  const hasScoreHistory = known(budgetHistory) > 1 || known(paidHistory) > 1;
  const hasCost =
    known(program.tuitionHistory) > 1 || known(program.placesHistory) > 1;
  const hasExams =
    program.examRequirements.length > 0 ||
    Boolean(program.additionalExams?.length) ||
    hasSourcedValue(program.dviValue);

  const nav = [
    program.nextIntake
      ? ["#next-intake", `Приём ${program.nextIntake.year}`]
      : null,
    ["#fit", program.nextIntake ? `Шансы ${program.trust.dataYear}` : "Шансы"],
    hasExams
      ? [
          "#exams",
          program.nextIntake
            ? `Экзамены ${program.trust.dataYear}`
            : "Экзамены",
        ]
      : null,
    hasCost ? ["#cost", "По годам"] : null,
    hasQuotas ? ["#quotas", "Квоты"] : null,
    ["#sources", "Источник"],
  ].filter((item): item is [string, string] => Boolean(item));

  return (
    <>
      <header className="passport">
        <div className="shell">
          <ol className="crumbs">
            <li>
              <Link href="/programs">Программы</Link>
            </li>
            <li>
              <Link href={`/universities/${program.universitySlug}`}>
                {program.universityShort}
              </Link>
            </li>
          </ol>
          <p className="passport__kind">
            <span>{program.code}</span>
            <span>{program.level}</span>
            <span>{program.form.toLocaleLowerCase("ru")}</span>
            {program.duration && program.duration !== "Срок уточняется" && (
              <span>{program.duration}</span>
            )}
            {program.campus && <span>{program.campus}</span>}
          </p>
          <h1
            className={
              program.title.length > 60
                ? "passport__title passport__title--long"
                : "passport__title"
            }
          >
            {program.title}
          </h1>
          <p className="passport__lead">
            <Link href={`/universities/${program.universitySlug}`}>
              {program.university}
            </Link>
            {program.faculty ? `, ${program.faculty}` : ""}
          </p>
          <div className="passport__actions">
            <SavedProgramActions id={program.id} />
            <DirectionBookmark code={program.code} title={program.title} />
            <a
              className="btn btn--quiet btn--small out"
              href={program.sourceUrl}
              target="_blank"
              rel="noreferrer"
            >
              Документ вуза
            </a>
          </div>
          <dl className="facts passport__facts">
            <ScoreFact
              label="Проходной балл, бюджет"
              tone="budget"
              point={latest(budgetHistory)}
            />
            <ScoreFact
              label="Проходной балл, платное"
              tone="paid"
              point={latest(paidHistory)}
            />
            <SourcedMetric
              label="Бюджетные места"
              field={program.budgetPlacesValue}
            />
            <SourcedMetric
              label="Платные места"
              field={program.paidPlacesValue}
            />
            <SourcedMetric
              label="Стоимость года"
              field={program.tuitionValue}
              format={formatRoubles}
            />
          </dl>
          {occupancy}
          <p className="with-hint passport__trust" role="status">
            {isReviewed(program) ? (
              <>
                <span className="tag tag--ok">
                  <Icon name="verified" />
                  Проверено
                </span>
                {trustGaps.length > 0 && (
                  <Hint label="Чего пока нет">
                    В карточке пока нет: {trustGaps.join(", ")}.
                  </Hint>
                )}
              </>
            ) : (
              <>
                <span className="tag tag--wait">Неполные данные</span>
                <Hint label="Чего не хватает">
                  {trustGaps.length > 0
                    ? `Не хватает: ${trustGaps.join(", ")}. `
                    : ""}
                  {program.trust.note}
                </Hint>
              </>
            )}
          </p>
        </div>
      </header>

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

      <div className="shell">
        {program.nextIntake && (
          <UpcomingIntake
            key={program.slug}
            intake={program.nextIntake}
            program={program}
          />
        )}
        <section id="fit" className="section" aria-labelledby="fit-heading">
          <div className="section__head">
            <div>
              <div className="with-hint">
                <h2 id="fit-heading">
                  Шансы
                  {program.nextIntake ? ` · ${program.trust.dataYear}` : ""}
                </h2>
                <Hint label="Как считается">
                  Сумма твоих баллов сравнивается с проходным прошлой кампании.
                </Hint>
              </div>
            </div>
          </div>
          <div className={hasScoreHistory ? "split split--even" : "stack"}>
            <div className="stack">
              {distinctSubjects.length ? (
                <>
                  <FundingSelect value={funding} onChange={setFunding} />
                  <div className="score-grid">
                    {distinctSubjects.map((subject) => (
                      <div className="field" key={subject}>
                        <label
                          className="field__label"
                          htmlFor={`score-${subject}`}
                        >
                          {subject}
                        </label>
                        <input
                          className="input input--num"
                          id={`score-${subject}`}
                          type="number"
                          inputMode="numeric"
                          min="0"
                          max="100"
                          placeholder="0–100"
                          onChange={(event) =>
                            setScores((current) =>
                              updateScoreInput(
                                current,
                                subject,
                                event.target.value,
                              ),
                            )
                          }
                        />
                      </div>
                    ))}
                    <div className="field">
                      <label className="field__label" htmlFor="score-extra">
                        Индивидуальные достижения
                      </label>
                      <input
                        className="input input--num"
                        id="score-extra"
                        type="number"
                        inputMode="numeric"
                        min="0"
                        max="10"
                        value={achievements}
                        onChange={(event) =>
                          setAchievements(Number(event.target.value))
                        }
                      />
                    </div>
                  </div>
                  {program.examRequirements.some(
                    (exam) => exam.foreignLanguages?.length,
                  ) && (
                    <ForeignLanguageSelect
                      value={foreignLanguage}
                      onChange={setLanguage}
                    />
                  )}
                  <AdditionalExamInputs
                    funding={funding}
                    programs={[program]}
                    profile={profile}
                    onChange={(next) =>
                      setAdditionalExamScores(next.additionalExamScores ?? {})
                    }
                  />
                </>
              ) : (
                <p className="note">
                  Испытания ещё не сопоставлены с программой.
                </p>
              )}
              <div aria-live="polite">
                {touched && (
                  <div className={fitTone[match.category]}>
                    <p className="fit__verdict">
                      {MATCH_LABELS[match.category]}
                    </p>
                    <p className="fit__status">
                      {ELIGIBILITY_LABELS[match.eligibility]}
                    </p>
                    {(match.consideredScore !== null ||
                      match.margin !== null) && (
                      <p className="ledger__nums">
                        {match.consideredScore !== null && (
                          <span className="ledger__num">
                            <b>{match.consideredScore}</b> сумма
                          </span>
                        )}
                        {match.margin !== null && (
                          <span className="ledger__num">
                            <b>
                              {match.margin > 0 ? "+" : ""}
                              {match.margin}
                            </b>
                            {match.margin >= 0 ? "запас" : "нехватка"}
                          </span>
                        )}
                      </p>
                    )}
                    <MatchExplanation match={match} />
                  </div>
                )}
              </div>
            </div>
            {hasScoreHistory && (
              <div className="stack stack--loose">
                <HistoryChart
                  title="Проходной балл, бюджет"
                  points={budgetHistory}
                  comparable={false}
                  tone="budget"
                  min={2}
                />
                <HistoryChart
                  title="Проходной балл, платное"
                  points={paidHistory}
                  comparable={false}
                  tone="paid"
                  min={2}
                />
              </div>
            )}
          </div>
        </section>

        {hasExams && (
          <section
            id="exams"
            className="section"
            aria-labelledby="exams-heading"
          >
            <div className="section__head">
              <div>
                <div className="with-hint">
                  <h2 id="exams-heading">
                    Экзамены
                    {program.nextIntake ? ` · ${program.trust.dataYear}` : ""}
                  </h2>
                  <Hint label="Об испытаниях">
                    Альтернативные предметы объединены в один выбор. Минимумы
                    относятся к указанной кампании.
                  </Hint>
                </div>
              </div>
            </div>
            <div className="stack stack--loose">
              {program.examRequirements.length > 0 && (
                <div className="req-list">
                  {program.examRequirements.map((requirement) => (
                    <ProgramRequirement
                      key={requirement.id}
                      requirement={requirement}
                      paidOnly={noIntake(
                        program.budgetPlacesValue,
                        program.trust.dataYear,
                      )}
                    />
                  ))}
                </div>
              )}
              {program.additionalExams?.map((exam) => (
                <article className="stack stack--tight" key={exam.id}>
                  <h3>{exam.title.value}</h3>
                  <dl className="facts">
                    <SourcedMetric
                      label={
                        exam.paidMinimum
                          ? "Минимум на бюджет"
                          : "Минимум испытания"
                      }
                      field={exam.minimum}
                    />
                    {exam.paidMinimum && (
                      <SourcedMetric
                        label="Минимум на платное обучение"
                        field={exam.paidMinimum}
                      />
                    )}
                    <SourcedMetric
                      label="Максимум испытания"
                      field={exam.maximum}
                    />
                  </dl>
                </article>
              ))}
              <dl className="facts">
                {!program.additionalExams?.length && (
                  <>
                    <SourcedMetric label="ДВИ" field={program.dviValue} />
                    {program.dviMax.value !== null && (
                      <SourcedMetric
                        label="Максимум ДВИ"
                        field={program.dviMax}
                      />
                    )}
                    {program.dviMinimum && (
                      <SourcedMetric
                        label="Минимум ДВИ"
                        field={program.dviMinimum}
                      />
                    )}
                  </>
                )}
                <SourcedMetric
                  label="Индивидуальные достижения"
                  field={program.individualAchievementsMax}
                  format={(value) => `до ${value} баллов`}
                />
              </dl>
              {Boolean(program.admissionConditions?.length) && (
                <details className="fold">
                  <summary className="fold__head">
                    Другие основания поступления
                  </summary>
                  <dl className="fold__body facts">
                    {program.admissionConditions?.map((condition, index) => (
                      <SourcedMetric
                        key={index}
                        label="Условие приёма"
                        field={condition}
                      />
                    ))}
                  </dl>
                </details>
              )}
              {program.admissionsContact && (
                <ProgramContacts contact={program.admissionsContact} />
              )}
            </div>
          </section>
        )}

        {hasCost && (
          <section id="cost" className="section" aria-labelledby="cost-heading">
            <div className="section__head">
              <div>
                <h2 id="cost-heading">По годам</h2>
              </div>
            </div>
            <div className="split split--even">
              <HistoryChart
                title="Стоимость года"
                points={program.tuitionHistory}
                unit=" ₽"
                tone="paid"
                min={2}
              />
              <HistoryChart
                title="Бюджетные места"
                points={program.placesHistory}
                tone="budget"
                min={2}
              />
            </div>
          </section>
        )}

        {hasQuotas && (
          <section
            id="quotas"
            className="section"
            aria-labelledby="quotas-heading"
          >
            <div className="section__head">
              <div>
                <div className="with-hint">
                  <h2 id="quotas-heading">Квоты</h2>
                  <Hint label="О квотах">
                    Квоты входят в бюджетные места и не складываются с платными.
                  </Hint>
                </div>
              </div>
            </div>
            <dl className="facts">
              {quotaFields.map(([label, field]) => (
                <SourcedMetric key={label} label={label} field={field} />
              ))}
              <SourcedMetric
                label="Общежитие"
                field={program.hostel}
                format={(value) => (value ? "Есть" : "Нет")}
              />
              <SourcedMetric
                label="Военный учебный центр"
                field={program.militaryCenter}
                format={(value) => (value ? "Есть" : "Нет")}
              />
            </dl>
          </section>
        )}

        <section
          id="sources"
          className="section"
          aria-labelledby="sources-heading"
        >
          <div className="section__head">
            <div>
              <h2 id="sources-heading">Источник</h2>
            </div>
          </div>
          <dl className="spec">
            <div className="spec__row">
              <dt className="spec__key">Документ</dt>
              <dd className="spec__val">
                <a
                  className="out"
                  href={program.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  {program.trust.sourceDocumentTitle ??
                    program.trust.sourceName}
                </a>
              </dd>
            </div>
            {program.trust.sourcePage && (
              <div className="spec__row">
                <dt className="spec__key">Страница</dt>
                <dd className="spec__val">{program.trust.sourcePage}</dd>
              </div>
            )}
            {program.trust.sourceSection && (
              <div className="spec__row">
                <dt className="spec__key">Раздел</dt>
                <dd className="spec__val">{program.trust.sourceSection}</dd>
              </div>
            )}
            <div className="spec__row">
              <dt className="spec__key">Год</dt>
              <dd className="spec__val">{program.trust.dataYear}</dd>
            </div>
            <div className="spec__row">
              <dt className="spec__key">Проверено</dt>
              <dd className="spec__val">
                {formatDate(program.trust.checkedAt)}, {program.trust.checkedBy}
              </dd>
            </div>
          </dl>
          <p className="more">
            <a
              className="btn btn--quiet btn--small"
              href={`/support?program=${encodeURIComponent(program.slug)}`}
            >
              Сообщить об ошибке
            </a>
          </p>
        </section>
      </div>
    </>
  );
}
