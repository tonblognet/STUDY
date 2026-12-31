"use client";

import { useState } from "react";
import Link from "next/link";
import { intakeResult, type NextIntake } from "@/lib/admissions/next-intake";
import { prepareIntakeDraft } from "@/lib/admissions/intake-draft";
import { matchProgram } from "@/lib/admissions/matching";
import type { Program } from "@/lib/data";
import { useUserState } from "./user-state-provider";
import { formatDate } from "@/lib/ui/format";
import { Hint } from "./hint";
import { SourceLine } from "./source-line";

export function UpcomingIntake({
  intake,
  program,
}: {
  intake: NextIntake;
  program: Program;
}) {
  const { deviceScope } = useUserState();
  const [values, setValues] = useState<Record<string, string>>({});
  const {
    source,
    year,
    applicationsOpen,
    applicationsClose,
    requirements,
    achievements,
  } = intake;
  const scores = Object.fromEntries(
    Object.entries(values)
      .filter(([, raw]) => /^\d{1,3}$/.test(raw) && Number(raw) <= 100)
      .map(([subject, raw]) => [subject, Number(raw)]),
  );
  const { missing, below } = intakeResult(requirements, scores);
  const invalid = Object.keys(values).some(
    (key) => values[key] && scores[key] === undefined,
  );
  const entered = Object.values(values).some(Boolean);
  const match =
    entered && !invalid && !missing.length && !below.length
      ? matchProgram(
          program,
          {
            id: "intake",
            name: "ЕГЭ",
            scores,
            individualAchievements: 0,
            updatedAt: source.checkedAt,
          },
          intake.funding,
          year,
        )
      : null;
  const link = new URLSearchParams({
    fromIntake: program.slug,
    filters: JSON.stringify({
      year,
      referenceFunding: intake.funding,
      university: program.universitySlug,
      query: program.code,
      campus: program.campus ?? "",
      form: program.form,
    }),
  });
  return (
    <section
      className="section"
      id="next-intake"
      aria-labelledby="intake-title"
    >
      <div className="section__head">
        <div className="with-hint">
          <h2 id="intake-title">
            Приём {year} · {intake.funding === "paid" ? "платное" : "бюджет"}
          </h2>
          <Hint label="Как проверить минимумы">
            Для поступления по ЕГЭ после школы. В каждой группе нужен один
            предмет. Математика профильная.
          </Hint>
        </div>
        <a
          className="out"
          target="_blank"
          rel="noopener noreferrer"
          href={source.url}
        >
          Правила приёма {year}
        </a>
      </div>
      <div className="split split--even">
        <div className="stack">
          <div>
            <h3>Подача документов по ЕГЭ</h3>
            <p>
              <time dateTime={applicationsOpen}>
                {formatDate(applicationsOpen)}
              </time>{" "}
              —{" "}
              <time dateTime={applicationsClose}>
                {formatDate(applicationsClose)}
              </time>
            </p>
            <a
              className="src"
              href={source.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {source.section}
            </a>
          </div>
          {year === 2027 && (
            <div>
              <Link href="/admissions/2027">Расписание ЕГЭ 2027</Link>
            </div>
          )}
        </div>
        <div className="panel stack">
          <h3>Проверка минимумов {year}</h3>
          {requirements.map((options) => (
            <div className="stack stack--tight" key={options[0].subject}>
              {options.length > 1 && <strong>Один предмет на выбор</strong>}
              {options.map(({ subject, minimum }) => (
                <label className="campaign-exam" key={subject}>
                  <span>
                    {subject === "Математика"
                      ? "Профильная математика"
                      : subject}{" "}
                    · от {minimum}
                  </span>
                  <input
                    className="input"
                    type="text"
                    inputMode="numeric"
                    autoComplete="off"
                    placeholder="Балл"
                    value={values[subject] ?? ""}
                    aria-invalid={
                      !!values[subject] && scores[subject] === undefined
                    }
                    onChange={(event) =>
                      setValues({ ...values, [subject]: event.target.value })
                    }
                  />
                </label>
              ))}
            </div>
          ))}
          <p role="status">
            {invalid
              ? "Введи целые числа от 0 до 100."
              : !entered
                ? ""
                : below.length
                  ? "Ниже минимума по предметам — " + below.join(", ")
                  : missing.length
                    ? "Осталось проверить — " + missing.join(", ")
                    : "Минимумы ЕГЭ выполнены"}
          </p>
          {match?.consideredScore != null && (
            <p role="status">
              Сумма ЕГЭ · <strong>{match.consideredScore}</strong>
            </p>
          )}
          {achievements && intake.places !== 0 && (
            <div>
              <div className="with-hint">
                <p>
                  Общие достижения ·{" "}
                  <strong>
                    {achievements.maximum > 0 && "до "}
                    {achievements.maximum}{" "}
                    {achievements.maximum === 1 ? "балла" : "баллов"}
                  </strong>
                </p>
                <Hint label="Как учесть общие достижения">
                  {achievements.maximum > 0
                    ? "В подборе укажи баллы для этого вуза и вида финансирования. Они входят в конкурсную сумму."
                    : "В этом конкурсе вуз не добавляет баллы за общие достижения."}{" "}
                  Минимумы ЕГЭ проверяются отдельно.
                  <br />
                  {achievements.source.section}
                  <br />
                  Проверено {formatDate(achievements.source.checkedAt)}.
                </Hint>
              </div>
              <SourceLine
                year={year}
                url={achievements.source.url}
                label="Правила учёта достижений"
              />
            </div>
          )}
          {intake.places !== 0 && !invalid && (
            <Link
              href={"/match?" + link}
              prefetch={false}
              onNavigate={() =>
                prepareIntakeDraft(deviceScope, program.slug, scores)
              }
            >
              {entered
                ? "Продолжить с этими баллами"
                : "Подбор по баллам " + year}
            </Link>
          )}
          {entered && (
            <div>
              <button
                type="button"
                className="link-btn"
                onClick={() => setValues({})}
              >
                Очистить баллы
              </button>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
