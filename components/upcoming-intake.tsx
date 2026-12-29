"use client";

import { useState } from "react";
import Link from "next/link";
import { intakeResult, type NextIntake } from "@/lib/admissions/next-intake";
import { formatDate } from "@/lib/ui/format";
import { Hint } from "./hint";

export function UpcomingIntake({ intake }: { intake: NextIntake }) {
  const [values, setValues] = useState<Record<string, string>>({});
  const { source, year, applicationsOpen, applicationsClose, requirements } =
    intake;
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
              <p>
                <Link href={`/match?year=2027&funding=${intake.funding}`}>
                  Подбор по баллам 2027
                </Link>
              </p>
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
