"use client";

import Link from "next/link";
import type { Program } from "@/lib/data";
import type { ScoreSet } from "@/lib/admissions/types";
import {
  additionalExamKey,
  getAdditionalExams,
  type AdditionalExamProgram,
} from "@/lib/admissions/exams";

export function AdditionalExamInputs({
  programs,
  profile,
  onChange,
}: {
  programs: (AdditionalExamProgram &
    Pick<
      Program,
      "slug" | "universityShort" | "title" | "faculty" | "code" | "form"
    >)[];
  profile: ScoreSet;
  onChange: (profile: ScoreSet) => void;
}) {
  const exams = programs.flatMap((program) =>
    getAdditionalExams(program).map((exam) => ({ program, exam })),
  );
  if (!exams.length) return null;
  return (
    <details className="fold">
      <summary className="fold__head">
        Дополнительные испытания ({exams.length})
      </summary>
      <div className="fold__body stack">
        <p className="ledger__note">
          Укажите результат для конкретной программы. Общий балл ДВИ из старого
          набора нужно ввести заново.
        </p>
        {exams.map(({ program, exam }) => {
          const key = additionalExamKey(program, exam);
          return (
            <div className="field" key={key}>
              <label className="field__label" htmlFor={`exam-${key}`}>
                {program.universityShort}, {program.title},{" "}
                {program.faculty ? `${program.faculty}, ` : ""}
                {program.code}, {program.form.toLocaleLowerCase("ru")}:{" "}
                {exam.title.value ?? "ДВИ"}
              </label>
              <input
                className="input input--num"
                id={`exam-${key}`}
                type="number"
                inputMode="numeric"
                min="0"
                max={
                  exam.maximum.status === "verified"
                    ? (exam.maximum.value ?? 100)
                    : 100
                }
                step="1"
                value={profile.additionalExamScores?.[key] ?? ""}
                placeholder="Не введён"
                onChange={(event) => {
                  const next = { ...profile.additionalExamScores };
                  if (event.target.value === "") delete next[key];
                  else next[key] = Number(event.target.value);
                  onChange({ ...profile, additionalExamScores: next });
                }}
              />
              <p className="field__hint">
                <Link href={`/programs/${program.slug}`}>
                  Страница программы
                </Link>
                ,{" "}
                <a
                  href={exam.minimum.sourceUrl}
                  target="_blank"
                  rel="noreferrer"
                >
                  источник минимума, {exam.minimum.year}
                </a>
              </p>
            </div>
          );
        })}
      </div>
    </details>
  );
}
