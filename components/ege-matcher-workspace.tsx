"use client";
import { FundingSelect } from "./funding-select";
import { ForeignLanguageSelect } from "./foreign-language-select";
import { Hint } from "@/components/hint";
import { SourceLine } from "./source-line";
import { counted, sourceHost } from "@/lib/ui/format";

import Link from "next/link";
import { useEffect, useMemo, useState, useSyncExternalStore } from "react";
import {
  intakeDraftScores,
  clearIntakeDraft,
} from "@/lib/admissions/intake-draft";
import { matchDraft } from "@/lib/assistant/history";
import { matchViewSchema } from "@/lib/catalog/view-state";
import { useSavedFilters } from "./use-saved-filters";
import { useUserState } from "@/components/user-state-provider";
import {
  EXAM_SUBJECTS,
  PROGRAM_LEVELS,
  MATCH_LABELS,
  ELIGIBILITY_LABELS,
  DATA_STATUS_LABELS,
} from "@/lib/admissions/constants";
import { groupMatches } from "@/lib/admissions/matching";
import {
  selectScoreSubjects,
  updateScoreInput,
} from "@/lib/admissions/score-input";
import { AdditionalExamInputs } from "./additional-exam-inputs";
import { MatchExplanation } from "./match-explanation";
import { SavedProgramActions } from "./saved-program-actions";
import {
  DEFAULT_ADMISSION_FILTERS,
  matchesAdmissionFilters,
  type AdmissionFilters,
} from "@/lib/admissions/filters";
import { scoreSetSchema } from "@/lib/user-state/validation";
import type { MatchCategory, ScoreSet } from "@/lib/admissions/types";
import type { Program, University } from "@/lib/data";

const categories: Array<{ id: MatchCategory | "all"; label: string }> = [
  { id: "all", label: "Все" },
  { id: "high", label: "Выше проходного" },
  { id: "competitive", label: "На уровне" },
  { id: "ambitious", label: "Ниже проходного" },
  { id: "insufficient", label: "Без сравнения" },
];

const makeDraft = (): ScoreSet => ({
  id: "match-draft",
  name: "Основной набор",
  scores: {},
  individualAchievements: 0,
  updatedAt: new Date().toISOString(),
});

type WorkspaceProps = {
  programs: Program[];
  universities: University[];
  initialView?: string;
  fromScout?: string;
  fromIntake?: string;
};

type AchievementEntry = { key: string; input: string };

// groupMatches applies one score set to every row. Only a shared, verified
// rule can be used here, even if a single university is selected.
export function intakeAchievementField(
  programs: Program[],
  { year, university, referenceFunding }: AdmissionFilters,
  scoreSetId: string,
  entry: AchievementEntry | null,
  subjects: readonly string[] = [],
  foreignLanguage?: string,
) {
  if (year !== 2027 || university === "all" || !referenceFunding) return null;
  const first = programs[0];
  const rule = first?.nextIntake?.achievements;
  if (
    !rule ||
    !Number.isInteger(rule.maximum) ||
    rule.maximum <= 0 ||
    rule.maximum > 10 ||
    !sourceHost(rule.source.url) ||
    !/^[0-9a-f]{64}$/.test(rule.source.sha256)
  )
    return null;
  const shared = programs.every((program) => {
    const intake = program.nextIntake;
    const limit = intake?.achievements;
    return (
      program.universitySlug === university &&
      program.trust.dataYear !== year &&
      intake?.year === year &&
      intake.status === "verified" &&
      intake.path === "ege" &&
      intake.funding === referenceFunding &&
      intake.places !== 0 &&
      limit?.year === year &&
      limit.status === "verified" &&
      limit.maximum === rule.maximum &&
      limit.source.url === rule.source.url &&
      limit.source.sha256 === rule.source.sha256
    );
  });
  if (!shared) return null;
  const key = JSON.stringify([
    year,
    university,
    referenceFunding,
    scoreSetId,
    // A single university may credit the same essay only on certain profiles.
    programs.map((program) => program.slug).sort(),
    [...subjects].sort(),
    foreignLanguage,
    rule.maximum,
    rule.source.url,
    rule.source.sha256,
  ]);
  const input = entry?.key === key ? entry.input : "";
  const points = Number(input);
  return {
    key,
    university: first.universityShort,
    maximum: rule.maximum,
    url: rule.source.url,
    input,
    points:
      Number.isInteger(points) && points >= 0 && points <= rule.maximum
        ? points
        : null,
  };
}

const subscribe = () => () => {};
export function EgeMatcherWorkspace(props: WorkspaceProps) {
  const { deviceScope } = useUserState();
  const scope = useSyncExternalStore(
    subscribe,
    () => deviceScope,
    () => null,
  );
  return (
    <Workspace
      key={JSON.stringify([scope, props.fromScout, props.fromIntake])}
      {...props}
      scope={scope}
    />
  );
}

function Workspace({
  programs,
  universities,
  initialView,
  fromScout,
  fromIntake,
  scope,
}: WorkspaceProps & {
  scope: string | null;
}) {
  const { scoreSets, saveScoreSet, removeScoreSet } = useUserState();
  const [draft] = useState(() => matchDraft(scope, fromScout));
  const [intakeScores] = useState(() => intakeDraftScores(scope, fromIntake));
  useEffect(() => {
    if (scope && fromIntake) clearIntakeDraft();
  }, [scope, fromIntake]);
  const [profile, setProfile] = useState<ScoreSet>(() => ({
    ...makeDraft(),
    scores: draft?.scores ?? intakeScores ?? {},
  }));
  const [selected, setSelected] = useState<string[]>(
    draft?.subjects ?? Object.keys(intakeScores ?? {}),
  );
  const [onlySuggested, setOnlySuggested] = useState(!!draft?.programs.size);
  const [filters, setFilters] = useSavedFilters(
    "/match",
    matchViewSchema,
    "",
    initialView,
  );
  const { category, eligibility, referenceFunding, year } = filters;
  const upcoming = year === 2027;
  const campuses = useMemo(
    () =>
      [
        ...new Set(
          programs.flatMap((p) =>
            p.campus &&
            (p.trust.dataYear === year ||
              (p.nextIntake?.year === year &&
                p.nextIntake.funding === referenceFunding))
              ? [p.campus]
              : [],
          ),
        ),
      ].sort((a, b) => a.localeCompare(b, "ru")),
    [programs, year, referenceFunding],
  );
  const changeYear = (year: 2026 | 2027) => {
    setOnlySuggested(false);
    setExpanded(null);
    setFilters(
      matchViewSchema.parse({
        year,
        referenceFunding: year === 2027 ? "paid" : "budget",
      }),
    );
  };
  const setCategory = (value: MatchCategory | "all") =>
    setFilters((current) => ({ ...current, category: value }));
  const setEligibility = (value: string) =>
    setFilters((current) =>
      matchViewSchema.parse({ ...current, eligibility: value }),
    );
  const [saveError, setSaveError] = useState("");
  function filter<K extends keyof AdmissionFilters>(
    key: K,
    value: AdmissionFilters[K],
  ) {
    setFilters((current) => ({ ...current, [key]: value }));
  }
  const [expanded, setExpanded] = useState<string | null>(null);
  const [savedNotice, setSavedNotice] = useState(false);

  const filteredPrograms = useMemo(
    () =>
      programs.filter(
        (program) =>
          (!onlySuggested ||
            draft?.programs.has("/programs/" + program.slug)) &&
          matchesAdmissionFilters(program, filters),
      ),
    [programs, filters, onlySuggested, draft],
  );

  // This input belongs to the current calculation only, never to the saved
  // profile, public filters, or the draft transferred from another page.
  const [entry, setEntry] = useState<AchievementEntry | null>(null);
  const achievements = intakeAchievementField(
    filteredPrograms,
    filters,
    profile.id,
    entry,
    selected,
    profile.foreignLanguage,
  );
  if (entry && entry.key !== achievements?.key) setEntry(null);
  const points = achievements ? achievements.points : 0;
  const ready =
    selected.length > 0 &&
    selected.every((subject) => profile.scores[subject] !== undefined);
  const matches = useMemo(
    () =>
      ready && points !== null
        ? groupMatches(
            filteredPrograms,
            upcoming ? { ...profile, individualAchievements: points } : profile,
            referenceFunding,
            year,
          ).filter(
            ({ match }) =>
              eligibility === "all" || match.eligibility === eligibility,
          )
        : [],
    [
      filteredPrograms,
      profile,
      referenceFunding,
      eligibility,
      ready,
      year,
      upcoming,
      points,
    ],
  );
  const visible = matches.filter(
    ({ match }) => category === "all" || match.category === category,
  );
  const resultKey = JSON.stringify([filters, onlySuggested, profile, points]);
  const [page, setPage] = useState({ key: "", limit: 24 });
  const visibleLimit = page.key === resultKey ? page.limit : 24;
  const counts = useMemo(
    () =>
      matches.reduce<Record<MatchCategory, number>>(
        (acc, item) => {
          acc[item.match.category] += 1;
          return acc;
        },
        { high: 0, competitive: 0, ambitious: 0, insufficient: 0 },
      ),
    [matches],
  );

  function toggleSubject(subject: string) {
    const next = selected.includes(subject)
      ? selected.filter((item) => item !== subject)
      : [...selected, subject];
    setSelected(next);
    setProfile((item) => ({
      ...item,
      scores: selectScoreSubjects(item.scores, next),
      foreignLanguage: next.includes("Иностранный язык")
        ? item.foreignLanguage
        : undefined,
      updatedAt: new Date().toISOString(),
    }));
  }

  function save() {
    const id = profile.id === "match-draft" ? crypto.randomUUID() : profile.id;
    const next = { ...profile, id, updatedAt: new Date().toISOString() };
    const parsed = scoreSetSchema.safeParse({
      ...next,
      name: next.name.trim() || "Мой набор",
    });
    if (!parsed.success) {
      setSaveError(
        "Проверь название и баллы: нужны целые числа в допустимом диапазоне.",
      );
      return;
    }
    setSaveError("");
    saveScoreSet(parsed.data);
    setProfile(parsed.data);
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 1800);
  }

  function load(item: ScoreSet) {
    setProfile(item);
    setSelected(Object.keys(item.scores));
  }

  const activeFilters = [
    filters.query,
    filters.campus,
    filters.university !== "all",
    filters.level !== "all",
    filters.form !== "all",
    filters.funding !== "all",
    filters.maxPrice,
    eligibility !== "all",
    filters.accreditation !== "all",
    filters.quality !== "all",
    filters.hostel,
    filters.military,
  ].filter(Boolean).length;

  return (
    <div className="shell">
      <header className="page-head">
        <div className="with-hint">
          <h1>Шансы по ЕГЭ</h1>
          <Hint label="Как считается">
            Сумма твоих баллов сравнивается с проходным прошлых лет: виден запас
            или нехватка. Программы без проверенных экзаменов и проходного
            остаются в группе «Без сравнения».{" "}
            <Link href="/methodology">Методика</Link>
          </Hint>
        </div>
        <p className="page-head__meta">
          <Link href="/admissions/2027">ЕГЭ 2027 · даты и минимумы</Link>
        </p>
      </header>

      <div className="split split--filters">
        <aside className="stack" aria-label="Профиль ЕГЭ">
          <div className="panel stack">
            <h2 className="panel__title">Твои баллы</h2>
            <label className="field">
              <span className="field__label">Год приёма</span>
              <select
                className="select"
                value={year}
                onChange={(event) =>
                  changeYear(event.target.value === "2027" ? 2027 : 2026)
                }
              >
                <option>2027</option>
                <option>2026</option>
              </select>
            </label>
            <FundingSelect
              value={referenceFunding}
              onChange={(value) =>
                setFilters((current) => ({
                  ...current,
                  referenceFunding: value,
                  funding: current.funding === "all" ? "all" : value,
                  maxPrice: value === "budget" ? "" : current.maxPrice,
                }))
              }
            />
            <fieldset className="stack stack--tight">
              <legend className="field__label">Предметы</legend>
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
                    {subject}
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
            <div className="score-grid score-grid--rail">
              {selected.map((subject) => (
                <div className="field" key={subject}>
                  <label className="field__label" htmlFor={`match-${subject}`}>
                    {subject}
                  </label>
                  <input
                    className="input input--num"
                    id={`match-${subject}`}
                    type="number"
                    inputMode="numeric"
                    min="0"
                    max="100"
                    value={profile.scores[subject] ?? ""}
                    onChange={(event) =>
                      setProfile((current) => ({
                        ...current,
                        scores: updateScoreInput(
                          current.scores,
                          subject,
                          event.target.value,
                        ),
                      }))
                    }
                  />
                </div>
              ))}
              {!upcoming && (
                <div className="field">
                  <label className="field__label" htmlFor="match-achievements">
                    Достижения
                  </label>
                  <input
                    className="input input--num"
                    id="match-achievements"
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
              )}
            </div>
            {!upcoming && (
              <AdditionalExamInputs
                funding={referenceFunding}
                programs={filteredPrograms}
                profile={profile}
                onChange={setProfile}
              />
            )}
            {!upcoming && profile.dviScore !== undefined && (
              <p className="note">
                Балл ДВИ укажи отдельно для каждой программы.
              </p>
            )}
            <div className="field">
              <label className="field__label" htmlFor="match-set-name">
                Название набора
              </label>
              <input
                className="input"
                id="match-set-name"
                maxLength={80}
                value={profile.name}
                onChange={(event) =>
                  setProfile((current) => ({
                    ...current,
                    name: event.target.value,
                  }))
                }
              />
            </div>
            {scoreSets.length > 0 && (
              <div className="field">
                <label className="field__label" htmlFor="match-saved-sets">
                  Сохранённые наборы
                </label>
                <select
                  className="select"
                  id="match-saved-sets"
                  value={
                    scoreSets.some((item) => item.id === profile.id)
                      ? profile.id
                      : ""
                  }
                  onChange={(event) => {
                    const item = scoreSets.find(
                      (entry) => entry.id === event.target.value,
                    );
                    if (item) load(item);
                  }}
                >
                  <option value="">Текущий черновик</option>
                  {scoreSets.map((item) => (
                    <option value={item.id} key={item.id}>
                      {item.name}
                    </option>
                  ))}
                </select>
              </div>
            )}
            {saveError && (
              <p className="note note--alert" role="alert">
                {saveError}
              </p>
            )}
            <div className="cluster">
              <button
                className="btn btn--small"
                type="button"
                onClick={save}
                disabled={!ready}
              >
                {savedNotice ? "Набор сохранён" : "Сохранить набор"}
              </button>
              {profile.id !== "match-draft" && (
                <button
                  className="btn btn--danger btn--small"
                  type="button"
                  onClick={() => {
                    removeScoreSet(profile.id);
                    const draft = makeDraft();
                    setProfile(draft);
                    setSelected(Object.keys(draft.scores));
                  }}
                >
                  Удалить набор
                </button>
              )}
            </div>
          </div>

          <details className="fold" aria-label="Фильтры подбора">
            <summary className="fold__head">
              Уточнить выбор
              {activeFilters > 0 && (
                <span className="fold__aside">выбрано: {activeFilters}</span>
              )}
            </summary>
            <div className="fold__body stack">
              <div className="field">
                <label className="field__label" htmlFor="match-query">
                  Направление или код
                </label>
                <input
                  className="input"
                  id="match-query"
                  type="search"
                  value={filters.query}
                  onChange={(e) => filter("query", e.target.value)}
                />
              </div>
              <div className="field">
                <label className="field__label" htmlFor="match-campus">
                  Город обучения
                </label>
                <select
                  className="select"
                  id="match-campus"
                  value={filters.campus}
                  onChange={(event) =>
                    setFilters((current) => ({
                      ...current,
                      campus: event.target.value,
                      university: "all",
                    }))
                  }
                >
                  <option value="">Любой</option>
                  {filters.campus && !campuses.includes(filters.campus) && (
                    <option>{filters.campus}</option>
                  )}
                  {campuses.map((campus) => (
                    <option key={campus}>{campus}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="match-university">
                  Университет
                </label>
                <select
                  className="select"
                  id="match-university"
                  value={filters.university}
                  onChange={(e) => filter("university", e.target.value)}
                >
                  <option value="all">Все вузы</option>
                  {universities.map((item) => (
                    <option value={item.slug} key={item.id}>
                      {item.shortName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="match-level">
                  Уровень
                </label>
                <select
                  className="select"
                  id="match-level"
                  value={filters.level}
                  onChange={(e) => filter("level", e.target.value)}
                >
                  <option value="all">Любой</option>
                  {PROGRAM_LEVELS.map((item) => (
                    <option key={item}>{item}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label className="field__label" htmlFor="match-form">
                  Форма обучения
                </label>
                <select
                  className="select"
                  id="match-form"
                  value={filters.form}
                  onChange={(e) => filter("form", e.target.value)}
                >
                  <option value="all">Любая</option>
                  <option>Очная</option>
                  <option>Очно-заочная</option>
                  <option>Заочная</option>
                </select>
              </div>
              {!upcoming && (
                <>
                  <div className="field">
                    <label className="field__label" htmlFor="match-funding">
                      Места
                    </label>
                    <select
                      className="select"
                      id="match-funding"
                      value={filters.funding}
                      onChange={(e) =>
                        setFilters((current) => ({
                          ...current,
                          funding: e.target
                            .value as AdmissionFilters["funding"],
                          referenceFunding:
                            e.target.value === "paid" ? "paid" : "budget",
                        }))
                      }
                    >
                      <option value="all">Бюджет и платно</option>
                      <option value="budget">Подтверждённые бюджетные</option>
                      <option value="paid">Подтверждённые платные</option>
                    </select>
                  </div>
                  <div className="field">
                    <label className="field__label" htmlFor="match-price">
                      Стоимость платного обучения до, ₽/год
                    </label>
                    <input
                      className="input input--num"
                      id="match-price"
                      type="number"
                      inputMode="numeric"
                      min="0"
                      value={filters.maxPrice}
                      onChange={(e) => filter("maxPrice", e.target.value)}
                      placeholder="Без ограничения"
                    />
                  </div>
                </>
              )}
              <div className="field">
                <label className="field__label" htmlFor="match-eligibility">
                  Проверка испытаний
                </label>
                <select
                  className="select"
                  id="match-eligibility"
                  value={eligibility}
                  onChange={(e) => setEligibility(e.target.value)}
                >
                  <option value="all">Все результаты</option>
                  {Object.entries(ELIGIBILITY_LABELS).map(([value, label]) => (
                    <option key={value} value={value}>
                      {label}
                    </option>
                  ))}
                </select>
              </div>
              {!upcoming && (
                <>
                  <div className="field">
                    <label
                      className="field__label"
                      htmlFor="match-accreditation"
                    >
                      Аккредитация программы
                    </label>
                    <select
                      className="select"
                      id="match-accreditation"
                      value={filters.accreditation}
                      onChange={(e) =>
                        filter(
                          "accreditation",
                          e.target.value as AdmissionFilters["accreditation"],
                        )
                      }
                    >
                      <option value="all">Любой статус</option>
                      <option value="verified">Подтверждена</option>
                      <option value="unknown">Не проверена</option>
                    </select>
                  </div>
                  <div className="field">
                    <label className="field__label" htmlFor="match-quality">
                      Качество данных
                    </label>
                    <select
                      className="select"
                      id="match-quality"
                      value={filters.quality}
                      onChange={(e) => filter("quality", e.target.value)}
                    >
                      <option value="all">Любое</option>
                      {Object.entries(DATA_STATUS_LABELS).map(
                        ([value, label]) => (
                          <option key={value} value={value}>
                            {label}
                          </option>
                        ),
                      )}
                    </select>
                  </div>
                  <div>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={filters.hostel}
                        onChange={(e) => filter("hostel", e.target.checked)}
                      />
                      Подтверждено общежитие
                    </label>
                    <label className="check">
                      <input
                        type="checkbox"
                        checked={filters.military}
                        onChange={(e) => filter("military", e.target.checked)}
                      />
                      Подтверждён военный учебный центр
                    </label>
                  </div>
                </>
              )}

              <p>
                <button
                  type="button"
                  className="btn btn--quiet btn--small"
                  onClick={() => {
                    setFilters(
                      matchViewSchema.parse({
                        ...DEFAULT_ADMISSION_FILTERS,
                        year,
                        referenceFunding,
                      }),
                    );
                  }}
                >
                  Сбросить фильтры
                </button>
              </p>
            </div>
          </details>
        </aside>

        <section className="stack" aria-label="Результаты подбора">
          {!!draft?.programs.size && (
            <label className="check">
              <input
                type="checkbox"
                checked={onlySuggested}
                onChange={(event) => setOnlySuggested(event.target.checked)}
              />
              Только программы из ответа Скаута
            </label>
          )}
          {achievements && (
            <div className="cluster">
              <div className="field">
                <div className="with-hint">
                  <label
                    className="field__label"
                    htmlFor="match-intake-achievements"
                  >
                    Общие достижения · {achievements.university}
                  </label>
                  <Hint label="Как учесть достижения">
                    Укажи только баллы, которые вуз засчитывает на всех
                    выбранных программах. Они действуют только в текущем расчёте
                    и не сохраняются в наборе.
                  </Hint>
                </div>
                <input
                  className="input input--num"
                  id="match-intake-achievements"
                  aria-describedby="match-achievements-source"
                  aria-invalid={points === null}
                  type="number"
                  inputMode="numeric"
                  autoComplete="off"
                  min={0}
                  max={achievements.maximum}
                  value={achievements.input}
                  onChange={(event) =>
                    setEntry({
                      key: achievements.key,
                      input: event.target.value,
                    })
                  }
                />
              </div>
              <div id="match-achievements-source">
                <p className="field__hint">
                  Максимум{" "}
                  {counted(achievements.maximum, ["балл", "балла", "баллов"])} ·{" "}
                  {referenceFunding === "paid" ? "платное обучение" : "бюджет"}
                </p>
                <SourceLine
                  year={year}
                  url={achievements.url}
                  label="Правила учёта достижений"
                />
                {points === null && (
                  <p className="field__error" role="alert">
                    Введи целое число от 0 до {achievements.maximum}
                  </p>
                )}
              </div>
            </div>
          )}
          {points === null ? null : !ready ? (
            <div className="state" role="status">
              <h2 className="state__title">
                {selected.length
                  ? "Введи баллы по выбранным предметам"
                  : "Выбери предметы и введи баллы ЕГЭ"}
              </h2>
              <p className="state__text">
                Сравним твою сумму с проходными баллами прошлых лет и проверим
                минимумы по каждому экзамену.
              </p>
              <Link href="/programs#scout">Подбор со Скаутом</Link>
            </div>
          ) : (
            <>
              <div className="result-bar">
                <h2 className="result-bar__count" role="status">
                  Найдено: {visible.length}
                </h2>
                <Link href={upcoming ? "/programs?year=2027" : "/programs"}>
                  Все программы
                </Link>
              </div>
              <div
                className="chips chips--scroll"
                role="group"
                aria-label="Категории результата"
              >
                {categories.map((item) => (
                  <button
                    type="button"
                    className="chip"
                    aria-pressed={category === item.id}
                    key={item.id}
                    onClick={() => setCategory(item.id)}
                  >
                    {item.label}
                    <span className="chip__count">
                      {item.id === "all" ? matches.length : counts[item.id]}
                    </span>
                  </button>
                ))}
              </div>
            </>
          )}
          {ready && points !== null && visible.length === 0 && (
            <div className="state" role="status">
              <h3 className="state__title">Нет программ по этим условиям</h3>
              {upcoming && (
                <Link href="/admissions/2027#minimums">Минимумы ЕГЭ 2027</Link>
              )}
            </div>
          )}
          {visible.length > 0 && (
            <ol className="ledger">
              {visible.slice(0, visibleLimit).map(({ program, match }) => {
                const open = expanded === program.id;
                const source =
                  match.funding === "paid"
                    ? program.paidPassingHistory?.find(
                        (score) => score.year === match.referenceYear,
                      )?.sourceUrl
                    : upcoming
                      ? program.passingHistory.find(
                          (score) => score.year === match.referenceYear,
                        )?.sourceUrl
                      : program.passingScoreValue.sourceUrl;
                return (
                  <li className="ledger__row" key={program.id}>
                    <div className="stack stack--tight">
                      <h3 className="ledger__title">
                        <Link
                          prefetch={false}
                          href={`/programs/${program.slug}${upcoming ? "#next-intake" : ""}`}
                        >
                          {program.title}
                        </Link>
                      </h3>
                      <p className="ledger__meta">
                        <b>{program.universityShort}</b>
                        <span>{program.code}</span>
                        <span>{program.level}</span>
                        <span>{program.form}</span>
                        {program.campus && <span>{program.campus}</span>}
                        <a
                          className="src"
                          href={
                            upcoming
                              ? program.nextIntake?.source.url
                              : program.admissionsUrl
                          }
                          target="_blank"
                          rel="noreferrer"
                        >
                          Условия {year}
                        </a>
                      </p>
                      <p className="cluster">
                        <span
                          className={
                            match.category === "high"
                              ? "tag tag--budget"
                              : match.category === "competitive"
                                ? "tag tag--main"
                                : match.category === "ambitious"
                                  ? "tag tag--wait"
                                  : "tag"
                          }
                        >
                          {MATCH_LABELS[match.category]}
                        </span>
                        <span className="src">
                          {ELIGIBILITY_LABELS[match.eligibility]}
                        </span>
                      </p>
                      {open && (
                        <div className="panel stack stack--tight">
                          <MatchExplanation match={match} />
                          <p>
                            <a
                              className="out"
                              href={
                                upcoming
                                  ? program.nextIntake?.source.url
                                  : program.admissionsUrl
                              }
                              target="_blank"
                              rel="noreferrer"
                            >
                              Условия приёма у вуза
                            </a>
                          </p>
                        </div>
                      )}
                    </div>
                    <div className="stack stack--tight">
                      <p className="ledger__nums">
                        {match.consideredScore !== null && (
                          <span className="ledger__num">
                            <b>{match.consideredScore}</b>твои
                          </span>
                        )}
                        {match.passingScore !== null &&
                          source &&
                          /^https?:\/\//.test(source) && (
                            <span className="ledger__num">
                              <a
                                href={source}
                                target="_blank"
                                rel="noopener noreferrer"
                              >
                                <b
                                  className={
                                    match.funding === "paid"
                                      ? "mark mark--paid"
                                      : "mark mark--budget"
                                  }
                                >
                                  {match.passingScore}
                                </b>
                              </a>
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
                      <div className="ledger__side">
                        <button
                          type="button"
                          className="link-btn"
                          aria-expanded={open}
                          onClick={() => setExpanded(open ? null : program.id)}
                        >
                          {open ? "Скрыть" : "Почему так"}
                        </button>
                        <SavedProgramActions id={program.id} compact />
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
          {visibleLimit < visible.length && (
            <p className="more">
              <button
                type="button"
                className="btn btn--quiet"
                onClick={() =>
                  setPage({ key: resultKey, limit: visibleLimit + 24 })
                }
              >
                Показать ещё: {Math.min(24, visible.length - visibleLimit)}
              </button>
            </p>
          )}
        </section>
      </div>
    </div>
  );
}
