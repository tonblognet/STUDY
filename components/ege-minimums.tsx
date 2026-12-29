"use client";

import { useState } from "react";
import { EXAM_SUBJECTS } from "@/lib/admissions/constants";
import type { ege2027 } from "@/lib/admissions/ege-2027";
import { Hint } from "./hint";
import { Icon } from "./icon";

type Subject = (typeof EXAM_SUBJECTS)[number];
type Props = Pick<typeof ege2027, "minimums" | "sources" | "year">;

export function EgeMinimums({ minimums, sources, year }: Props) {
  const [subject, setSubject] = useState<Subject>("Русский язык");
  const [scores, setScores] = useState<Partial<Record<Subject, string>>>({});
  const raw = scores[subject] ?? "";
  const value =
    /^\d{1,3}$/.test(raw) && Number(raw) <= 100 ? Number(raw) : null;
  const invalid = !!raw && value === null;

  return (
    <section
      id="minimums"
      className="panel stack"
      aria-labelledby="minimums-heading"
    >
      <div className="with-hint">
        <h2 id="minimums-heading">Минимумы ЕГЭ {year}</h2>
        <Hint align="end" label="Чьи минимумы здесь указаны">
          Каждый порог действует в вузах своего ведомства. Вуз может установить
          более высокий минимум. Для поступления по конкурсу важна сумма баллов.
        </Hint>
      </div>
      <label className="field">
        <span className="field__label">Предмет ЕГЭ</span>
        <select
          className="select"
          value={subject}
          onChange={(event) => setSubject(event.target.value as Subject)}
        >
          {EXAM_SUBJECTS.map((name) => (
            <option key={name} value={name}>
              {name === "Математика" ? "Профильная математика" : name}
            </option>
          ))}
        </select>
      </label>
      <label className="field">
        <span className="field__label">Твой балл по предмету</span>
        <input
          className="input"
          type="text"
          inputMode="numeric"
          autoComplete="off"
          placeholder="От 0 до 100"
          value={raw}
          onChange={(event) =>
            setScores({ ...scores, [subject]: event.target.value })
          }
          aria-invalid={invalid}
          aria-describedby={invalid ? "score-error" : undefined}
        />
      </label>
      {invalid && (
        <p id="score-error" role="alert">
          Введи целое число от 0 до 100.
        </p>
      )}
      <div className="campaign-scores" aria-live="polite" aria-atomic="true">
        {(["science", "education"] as const).map((key) => {
          const minimum = minimums[subject][key];
          const source = sources[key];
          return (
            <div key={key} className="stack stack--tight">
              <span>
                Вузы {key === "science" ? "Минобрнауки" : "Минпросвещения"}
              </span>
              <strong>{minimum}</strong>
              {value !== null &&
                (value >= minimum ? (
                  <span className="iconed">
                    <Icon name="check" />
                    Минимум набран
                  </span>
                ) : (
                  <span>До минимума ещё {minimum - value}</span>
                ))}
              <a
                className="out"
                href={source.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                Приказ {source.order}
              </a>
            </div>
          );
        })}
      </div>
      {Object.values(scores).some(Boolean) && (
        <div>
          <button
            className="link-btn"
            type="button"
            onClick={() => setScores({})}
          >
            Очистить баллы
          </button>
        </div>
      )}
    </section>
  );
}
