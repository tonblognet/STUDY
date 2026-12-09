import type { EducationPathwayContext } from "@/lib/education-pathways";
import { formatDate, sourceHost } from "@/lib/ui/format";

/**
 * Общие условия поступления вуза по уровням: предыдущее образование, основа
 * приёма, сроки кампании и официальные источники с датой проверки.
 */
export function UniversityLevelConditions({
  pathways,
}: {
  pathways: EducationPathwayContext[];
}) {
  if (!pathways.length) return null;
  return (
    <section
      id="levels"
      className="section"
      aria-labelledby="level-conditions-heading"
    >
      <div className="section__head">
        <div>
          <h2 id="level-conditions-heading">Условия поступления по уровням</h2>
          <p className="section__lead">
            Общие правила вуза для каждого уровня. Состав испытаний и сроки
            конкретной программы сверяйте на её странице у вуза.
          </p>
        </div>
      </div>
      {pathways.map((pathway) => (
        <details className="fold" key={pathway.key}>
          <summary className="fold__head">{pathway.title}</summary>
          <div className="fold__body stack">
            <dl className="spec">
              <div className="spec__row">
                <dt className="spec__key">Предыдущее образование</dt>
                <dd className="spec__val">{pathway.priorEducation}</dd>
              </div>
              <div className="spec__row">
                <dt className="spec__key">Основа поступления</dt>
                <dd className="spec__val">{pathway.admissionBasis}</dd>
              </div>
              {pathway.dates.length > 0 && (
                <div className="spec__row">
                  <dt className="spec__key">Сроки</dt>
                  <dd className="spec__val">
                    <ul className="plain-list">
                      {pathway.dates.map((date) => (
                        <li key={`${date.year}:${date.label}`}>{date.label}</li>
                      ))}
                    </ul>
                  </dd>
                </div>
              )}
            </dl>
            {pathway.notes.map((note) => (
              <p className="ledger__note" key={note}>
                {note}
              </p>
            ))}
            {pathway.sources.length > 0 && (
              <ul className="plain-list">
                {pathway.sources.map((source) => (
                  <li className="src" key={source.id}>
                    <a href={source.url} target="_blank" rel="noreferrer">
                      {source.title}
                    </a>
                    , {sourceHost(source.url)}, проверено{" "}
                    {formatDate(source.checkedAt)}
                  </li>
                ))}
              </ul>
            )}
          </div>
        </details>
      ))}
    </section>
  );
}
