import {
  directoryEvidenceSummary,
  type DirectoryDetails,
} from "@/lib/directory/model";
import { formatDate, sourceHost } from "@/lib/ui/format";

const labels = {
  overview: "О вузе",
  fullName: "Юридическое наименование",
  shortName: "Официальное сокращение",
  regDate: "Дата создания по сведениям вуза",
  address: "Адрес организации",
  telephone: "Общий телефон вуза",
  email: "Общая электронная почта",
  admissionsUrl: "Раздел для поступающих",
  admissionsPhone: "Телефон приёмной комиссии",
  admissionsEmail: "Электронная почта приёмной комиссии",
} as const;

/** Названия сведений, которых в карточке пока нет. */
export function missingDirectoryFields(details?: DirectoryDetails): string[] {
  return Object.entries(labels)
    .filter(([key]) => !details?.fields[key as keyof typeof labels])
    .map(([, label]) => label.toLocaleLowerCase("ru"));
}

/** Сведения с сайта вуза и реестров: значение, источник и дата проверки. */
export function UniversityVerifiedDetails({
  details,
}: {
  details: DirectoryDetails;
}) {
  const evidence = directoryEvidenceSummary(details);
  const fields = Object.entries(labels).filter(
    ([key]) => details.fields[key as keyof typeof labels],
  );
  const hasLicense = Boolean(details.licenseExtract);
  if (
    !fields.length &&
    !hasLicense &&
    !details.documents.length &&
    !details.educationAreas.length
  )
    return null;
  return (
    <section id="about" className="section" aria-labelledby="about-heading">
      <div className="section__head">
        <div>
          <h2 id="about-heading">Сведения и документы вуза</h2>
          <p className="section__lead">
            {evidence.checkedAt
              ? `Последняя проверка основных сведений: ${formatDate(evidence.checkedAt)}. `
              : ""}
            Проверка контактов и адреса не подтверждает текущую лицензию или
            набор.
          </p>
        </div>
      </div>
      {fields.length > 0 && (
        <dl className="spec">
          {fields.map(([key, label]) => {
            const field = details.fields[key as keyof typeof labels]!;
            return (
              <div className="spec__row" key={key}>
                <dt className="spec__key">{label}</dt>
                <dd className="spec__val stack stack--tight">
                  {key === "admissionsUrl" &&
                  /^https?:\/\//.test(field.value) ? (
                    <a
                      className="out"
                      href={field.value}
                      target="_blank"
                      rel="noreferrer"
                    >
                      Открыть раздел для поступающих
                    </a>
                  ) : (
                    <span
                      className={key === "overview" ? "spec__long" : undefined}
                    >
                      {field.value}
                    </span>
                  )}
                  <span className="src">
                    <a href={field.sourceUrl} target="_blank" rel="noreferrer">
                      {sourceHost(field.sourceUrl) ?? "Источник"}
                    </a>
                    , {key === "overview" ? "снимок источника, " : ""}
                    {field.sourceYear} год, проверено{" "}
                    {formatDate(field.checkedAt)}
                  </span>
                </dd>
              </div>
            );
          })}
          {details.licenseExtract && (
            <div className="spec__row">
              <dt className="spec__key">
                Лицензия на образовательную деятельность
              </dt>
              <dd className="spec__val stack stack--tight">
                <strong>{details.licenseExtract.number}</strong>
                <span>
                  Статус в выписке: {details.licenseExtract.statusAsPublished}.
                  Дата выписки: {formatDate(details.licenseExtract.asOf)}.
                </span>
                <span className="src">
                  <a
                    href={details.licenseExtract.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                  >
                    Выписка из реестра
                  </a>
                  . {details.licenseRegistry.note}
                </span>
              </dd>
            </div>
          )}
        </dl>
      )}
      {details.documents.length > 0 && (
        <details className="fold">
          <summary className="fold__head">
            Документы, опубликованные вузом
            <span className="fold__aside">{details.documents.length}</span>
          </summary>
          <ul className="fold__body bullets">
            {details.documents.map((document) => (
              <li key={document.url}>
                <a
                  className="out"
                  href={document.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  {document.label ||
                    (document.kind === "accreditationDocLink"
                      ? "Документ об аккредитации"
                      : "Документ о лицензии")}
                </a>
              </li>
            ))}
          </ul>
        </details>
      )}
      {details.educationAreas.length > 0 && (
        <details className="fold">
          <summary className="fold__head">
            Области образования по мониторингу 2025
            <span className="fold__aside">{details.educationAreas.length}</span>
          </summary>
          <div className="fold__body stack stack--tight">
            <p className="ledger__note">
              Укрупнённые группы из отчёта Минобрнауки. Они описывают профиль
              вуза в период мониторинга и не подтверждают текущий набор.
            </p>
            <ul className="bullets">
              {details.educationAreas.map((area) => (
                <li key={area.code}>
                  {area.code} — {area.title}
                </li>
              ))}
            </ul>
            <p>
              <a
                className="out"
                href={details.educationAreas[0].sourceUrl}
                target="_blank"
                rel="noreferrer"
              >
                Открыть отчёт мониторинга
              </a>
            </p>
          </div>
        </details>
      )}
    </section>
  );
}
