import type { ExamRequirement, SourcedValue } from "@/lib/admissions/types";
import { DataSourceLink } from "./data-status";

function Minimum({
  subject,
  field,
}: {
  subject: string;
  field?: SourcedValue<number>;
}) {
  return (
    <li>
      <strong>
        {subject}
        {field?.value != null ? `: минимум ${field.value}` : ""}
      </strong>{" "}
      {field && <DataSourceLink field={field} compact />}
    </li>
  );
}

/** Одно испытание: предмет или выбор из нескольких, минимум, год и источник. */
export function ProgramRequirement({
  requirement,
  paidOnly = false,
}: {
  requirement: ExamRequirement;
  paidOnly?: boolean;
}) {
  return (
    <article className="req">
      <p className="req__label">
        {requirement.label}
        {requirement.subjects.length > 1 ? ", один предмет по выбору" : ""}
      </p>
      <h3 className="req__subjects">{requirement.subjects.join(" / ")}</h3>
      {requirement.foreignLanguages && (
        <p>{requirement.foreignLanguages.join(", ")}</p>
      )}
      {!(paidOnly && requirement.paidSubjectMinimums) &&
        (requirement.subjectMinimums ? (
          <>
            {requirement.paidSubjectMinimums && (
              <p className="req__label">Минимумы на бюджет</p>
            )}
            <ul className="plain-list">
              {requirement.subjects.map((subject) => (
                <Minimum
                  key={subject}
                  subject={subject}
                  field={requirement.subjectMinimums![subject]}
                />
              ))}
            </ul>
          </>
        ) : (
          requirement.minimum.value !== null && (
            <p>
              <strong>минимум {requirement.minimum.value}</strong>{" "}
              <DataSourceLink field={requirement.minimum} />
            </p>
          )
        ))}
      {requirement.paidSubjectMinimums && (
        <>
          <p className="req__label">Минимумы на платное обучение</p>
          <ul className="plain-list">
            {Object.entries(requirement.paidSubjectMinimums).map(
              ([subject, field]) => (
                <Minimum key={subject} subject={subject} field={field} />
              ),
            )}
          </ul>
        </>
      )}
    </article>
  );
}
