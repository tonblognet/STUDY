import type evidenceType from "@/data-sources/release/2026-12/evidence/2026-11-16-hse-campus-services.json";

const labels: Record<string, string> = {
  applications_open: "Начало приёма документов",
  budget_submission_ege_or_bvi: "Документы на бюджет по ЕГЭ и БВИ",
  budget_submission_internal_or_creative:
    "Документы на бюджет с испытаниями вуза",
  contract_submission_ege: "Документы на платное по ЕГЭ",
  contract_submission_internal_or_creative:
    "Документы на платное с испытаниями вуза",
  budget_ranked_lists: "Публикация конкурсных списков",
  budget_priority_consent: "Согласие на приоритетном этапе",
  budget_general_consent: "Согласие на основном этапе",
  budget_priority_enrollment_order: "Приказ приоритетного этапа",
  budget_general_enrollment_order: "Приказ основного этапа",
  contract_conclusion_deadline: "Завершение заключения договоров",
  contract_enrollment_deadline: "Завершение платного зачисления",
};
const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "long",
  timeZone: "Europe/Moscow",
});

export function HseCampusAdmissions({
  data: evidence,
}: {
  data: typeof evidenceType;
}) {
  const sources: Record<string, { url: string }> = evidence.sources;
  return (
    <section
      id="campuses"
      className="section"
      aria-labelledby="hse-campus-heading"
    >
      <div className="section__head">
        <div>
          <h2 id="hse-campus-heading">Сроки и условия в кампусах</h2>
          <p className="section__lead">
            Даты относятся к бакалавриату и специалитету 2026 года. Контакты
            общежитий и военной подготовки проверены 16 ноября 2026 года.
          </p>
        </div>
      </div>
      {evidence.campusAdmissionDeadlines.map((campus) => {
        const housing = evidence.housing.find(
          (row) => row.campus === campus.campus,
        )!;
        const military = evidence.militaryTraining.find(
          (row) => row.campus === campus.campus,
        )!;
        return (
          <details key={campus.campus} className="fold">
            <summary className="fold__head">{campus.campusName}</summary>
            <div className="fold__body stack">
              <h3>Приёмная кампания {campus.admissionYear}</h3>
              <p>
                <a
                  className="out"
                  href={sources[campus.deadlines[0].sourceKey].url}
                  target="_blank"
                  rel="noreferrer"
                >
                  Информация приёмной комиссии
                </a>
              </p>
              <dl className="spec">
                {campus.deadlines.map((event) => (
                  <div className="spec__row" key={event.event}>
                    <dt className="spec__key">{labels[event.event]}</dt>
                    <dd className="spec__val">
                      <a
                        href={sources[event.sourceKey].url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {dateFormat.format(
                          new Date(event.date + "T12:00:00+03:00"),
                        )}
                        {event.time ? `, ${event.time} МСК` : ""}
                      </a>
                      <p className="ledger__note">{event.scope}</p>
                    </dd>
                  </div>
                ))}
              </dl>
              <div className="cols">
                <article className="panel stack stack--tight">
                  <h3 className="panel__title">Общежития</h3>
                  <p>{housing.contactUnit}</p>
                  {"address" in housing && housing.address && (
                    <p>{housing.address}</p>
                  )}
                  <p>{housing.phoneRaw}</p>
                  {"email" in housing && housing.email && (
                    <p>
                      <a href={`mailto:${housing.email}`}>{housing.email}</a>
                    </p>
                  )}
                  <p>
                    <a
                      className="out"
                      href={sources[housing.contactSourceKey].url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Контакты и адреса
                    </a>
                  </p>
                  <p>
                    <a
                      className="out"
                      href={housing.allocationRulesUrl}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Порядок предоставления места
                    </a>
                  </p>
                  <p className="ledger__note">
                    Заселение зависит от категории студента и правил кампуса.
                    Тарифы и наличие мест проверяются по году поступления.
                  </p>
                </article>
                <article className="panel stack stack--tight">
                  <h3 className="panel__title">Военная подготовка</h3>
                  <p>{military.address}</p>
                  <p>{military.phoneRaw}</p>
                  {military.emails.map((email) => (
                    <p key={email}>
                      <a href={`mailto:${email}`}>{email}</a>
                    </p>
                  ))}
                  <p>
                    <a
                      className="out"
                      href={sources[military.sourceKey].url}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Военный учебный центр
                    </a>
                  </p>
                  {military.admissionUrl && (
                    <p>
                      <a
                        className="out"
                        href={military.admissionUrl}
                        target="_blank"
                        rel="noreferrer"
                      >
                        Условия конкурсного отбора
                      </a>
                    </p>
                  )}
                  <p className="ledger__note">
                    Доступность подготовки зависит от программы, здоровья и
                    отдельного отбора. Год набора указан на странице ВУЦ.
                  </p>
                </article>
              </div>
            </div>
          </details>
        );
      })}
    </section>
  );
}
