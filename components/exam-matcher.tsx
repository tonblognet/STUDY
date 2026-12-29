"use client";
import { FundingSelect } from "./funding-select";
import { ForeignLanguageSelect } from "./foreign-language-select";
import type { Funding } from "@/lib/admissions/types";

import { AdditionalExamInputs } from "./additional-exam-inputs";
import { MatchExplanation } from "./match-explanation";
import { scoreSetSchema } from "@/lib/user-state/validation";
import Link from "next/link";
import { useMemo, useState } from "react";
import {
  EXAM_SUBJECTS,
  MATCH_LABELS,
  ELIGIBILITY_LABELS,
} from "@/lib/admissions/constants";
import { groupMatches } from "@/lib/admissions/matching";
import {
  selectScoreSubjects,
  updateScoreInput,
} from "@/lib/admissions/score-input";
import { useUserState } from "@/components/user-state-provider";
import type { ScoreSet } from "@/lib/admissions/types";
import type { Program } from "@/lib/data";
import {
  makeInitialScoreProfile as makeInitial,
  selectScoreProfile,
} from "@/lib/admissions/score-profiles";

export function ExamMatcher({
  programs,
  compact = false,
}: {
  programs: Program[];
  compact?: boolean;
}) {
  const [funding, setFunding] = useState<Funding>("budget");
  const [profile, setProfile] = useState<ScoreSet>(makeInitial);
  const [selected, setSelected] = useState<string[]>([
    "Русский язык",
    "Математика",
    "Информатика",
  ]);
  const {
    scoreSets: saved,
    saveScoreSet,
    removeScoreSet,
    storageMode,
    error,
  } = useUserState();
  const cannotSave =
    storageMode === "loading" ||
    storageMode === "unavailable" ||
    Boolean(error);
  const [saveError, setSaveError] = useState("");
  const [showResults, setShowResults] = useState(false);
  const results = useMemo(
    () => groupMatches(programs, profile, funding),
    [programs, profile, funding],
  );

  function toggleSubject(subject: string) {
    const next = selected.includes(subject)
      ? selected.filter((item) => item !== subject)
      : [...selected, subject];
    setSelected(next);
    setProfile((current) => ({
      ...current,
      scores: selectScoreSubjects(current.scores, next),
      foreignLanguage: next.includes("Иностранный язык")
        ? current.foreignLanguage
        : undefined,
    }));
  }

  function setScore(subject: string, value: string) {
    setProfile((current) => ({
      ...current,
      scores: updateScoreInput(current.scores, subject, value),
      updatedAt: new Date().toISOString(),
    }));
  }

  function saveProfile() {
    const item = {
      ...profile,
      id: profile.id === "draft" ? crypto.randomUUID() : profile.id,
      name: profile.name.trim() || `Набор ${saved.length + 1}`,
      updatedAt: new Date().toISOString(),
    };
    const parsed = scoreSetSchema.safeParse(item);
    if (!parsed.success) {
      setSaveError("Проверь баллы и название набора.");
      return;
    }
    setSaveError("");
    saveScoreSet(parsed.data);
    setProfile(item);
  }

  function loadProfile(item: ScoreSet) {
    setProfile(item);
    setSelected(Object.keys(item.scores));
    setShowResults(item.id !== "draft");
  }

  const visibleResults = compact ? results.slice(0, 3) : results;
  return (
    <div className="stack" aria-labelledby="matcher-title">
      <div className="stack stack--tight">
        <h3 id="matcher-title">Предметы и баллы</h3>
      </div>
      {saved.length > 0 && (
        <div className="tools tools--inline">
          <div className="field">
            <label className="field__label" htmlFor="account-score-sets">
              Сохранённые наборы
            </label>
            <select
              className="select"
              id="account-score-sets"
              value={profile.id}
              onChange={(event) => {
                const item = selectScoreProfile(event.target.value, saved);
                if (item) loadProfile(item);
              }}
            >
              <option value="draft">Новый набор</option>
              {saved.map((item) => (
                <option value={item.id} key={item.id}>
                  {item.name}
                </option>
              ))}
            </select>
          </div>
          {profile.id !== "draft" && (
            <p>
              <button
                type="button"
                className="btn btn--danger btn--small"
                disabled={cannotSave}
                onClick={() => {
                  removeScoreSet(profile.id);
                  loadProfile(makeInitial());
                }}
              >
                Удалить набор
              </button>
            </p>
          )}
        </div>
      )}
      <FundingSelect value={funding} onChange={setFunding} />
      <fieldset className="stack stack--tight">
        <legend className="field__label">Выбери предметы</legend>
        <div className="chips">
          {EXAM_SUBJECTS.map((subject) => (
            <label
              className={
                selected.includes(subject)
                  ? "chip chip--on chip--check"
                  : "chip chip--check"
              }
              key={subject}
            >
              <input
                className="sr"
                type="checkbox"
                checked={selected.includes(subject)}
                onChange={() => toggleSubject(subject)}
              />
              <span>{subject}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {selected.includes("Иностранный язык") && (
        <ForeignLanguageSelect
          value={profile.foreignLanguage}
          onChange={(foreignLanguage) =>
            setProfile((current) => ({ ...current, foreignLanguage }))
          }
        />
      )}
      <div className="score-grid">
        {selected.map((subject) => (
          <div className="field" key={subject}>
            <label
              className="field__label"
              htmlFor={`account-score-${subject}`}
            >
              {subject}
            </label>
            <input
              className="input input--num"
              id={`account-score-${subject}`}
              type="number"
              min="0"
              max="100"
              inputMode="numeric"
              placeholder="из 100"
              value={profile.scores[subject] ?? ""}
              onChange={(event) => setScore(subject, event.target.value)}
            />
          </div>
        ))}
        <div className="field">
          <label className="field__label" htmlFor="account-achievements">
            Индивидуальные достижения
          </label>
          <input
            className="input input--num"
            id="account-achievements"
            type="number"
            inputMode="numeric"
            min="0"
            max="10"
            value={profile.individualAchievements}
            onChange={(event) =>
              setProfile((current) => ({
                ...current,
                individualAchievements: Number(event.target.value),
              }))
            }
          />
        </div>
      </div>
      <AdditionalExamInputs
        funding={funding}
        programs={programs}
        profile={profile}
        onChange={setProfile}
      />
      {saveError && (
        <p className="note note--alert" role="alert">
          {saveError}
        </p>
      )}
      <div className="tools tools--inline">
        <div className="field">
          <label className="field__label" htmlFor="account-set-name">
            Название набора
          </label>
          <input
            className="input"
            id="account-set-name"
            value={profile.name}
            onChange={(event) =>
              setProfile((current) => ({
                ...current,
                name: event.target.value,
              }))
            }
          />
        </div>
        <div className="cluster">
          <button
            type="button"
            className="btn"
            onClick={() => setShowResults(true)}
          >
            Показать программы
          </button>
          <button
            type="button"
            className="btn btn--quiet"
            onClick={saveProfile}
            disabled={cannotSave}
          >
            Сохранить набор
          </button>
        </div>
      </div>
      {showResults && (
        <div className="stack" aria-live="polite">
          <div className="stack stack--tight">
            <h3>Результат</h3>
          </div>
          <ol className="ledger">
            {visibleResults.map(({ program, match }) => (
              <li className="ledger__row" key={program.id}>
                <div className="stack stack--tight">
                  <h4 className="ledger__title">
                    <Link href={`/programs/${program.slug}`}>
                      {program.title}
                    </Link>
                  </h4>
                  <p className="ledger__meta">
                    <b>{program.universityShort}</b>
                    <span>{program.code}</span>
                  </p>
                  <p className="src">
                    {ELIGIBILITY_LABELS[match.eligibility]}.{" "}
                    {MATCH_LABELS[match.category]}
                  </p>
                  <details className="fold">
                    <summary className="fold__head">
                      Почему такой результат
                    </summary>
                    <div className="fold__body stack stack--tight">
                      <MatchExplanation match={match} />
                      <p className="src">
                        Полнота карточки: {program.trust.completeness}%.
                      </p>
                    </div>
                  </details>
                </div>
                <p className="ledger__nums">
                  {match.consideredScore !== null && (
                    <span className="ledger__num">
                      <b>{match.consideredScore}</b>твои баллы
                    </span>
                  )}
                  {match.passingScore !== null && (
                    <span className="ledger__num">
                      <b
                        className={
                          match.funding === "paid"
                            ? "mark mark--paid"
                            : "mark mark--budget"
                        }
                      >
                        {match.passingScore}
                      </b>
                      {match.funding === "paid" ? "договор" : "бюджет"},{" "}
                      {match.referenceYear}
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
              </li>
            ))}
          </ol>
          {compact && (
            <p>
              <Link className="btn btn--quiet btn--small" href="/match">
                Все результаты
              </Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
