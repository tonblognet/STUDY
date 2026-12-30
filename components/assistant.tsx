"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type FormEvent,
} from "react";
import { Hint } from "@/components/hint";
import { Icon } from "@/components/icon";
import { useUserState } from "@/components/user-state-provider";
import {
  answerSchema,
  historyLimit,
  maxMessageLength,
  type History,
} from "@/lib/assistant/contract";
import { matchHref, saveHistory, storedHistory } from "@/lib/assistant/history";

function Turn({ item }: { item: History[number] }) {
  const { question, answer } = item;
  return (
    <div className="assistant__turn">
      <p className="assistant__question">{question}</p>
      <div className="assistant__answer">
        {answer.paragraphs.map((line, i) => (
          <p key={i}>{line}</p>
        ))}
      </div>
      {answer.results.length > 0 && (
        <ul>
          {answer.results.map((row) => (
            <li
              className="assistant__result"
              key={JSON.stringify([row.href, row.title, row.university])}
            >
              <div>
                <strong>
                  <Link href={row.href} prefetch={false}>
                    {row.title}
                  </Link>
                </strong>
                <p className="assistant__meta">
                  {row.university} · {row.city}
                </p>
              </div>
              {row.facts.length > 0 && (
                <div>
                  {row.facts.map((fact) => (
                    <a
                      key={fact.label}
                      className="assistant__fact out"
                      href={fact.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {fact.label}
                    </a>
                  ))}
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
      {answer.campaign && (
        <div className="cluster">
          <Link
            href={
              answer.campaign === "colleges" && answer.collegeYear === 2026
                ? "/colleges?year=2026"
                : "/admissions/2027" +
                  (answer.calendarPeriod && answer.calendarPeriod !== "main"
                    ? "?period=" + answer.calendarPeriod
                    : "") +
                  "#" +
                  answer.campaign
            }
          >
            Приём {answer.collegeYear ?? 2027}
          </Link>
          {answer.references?.map((ref) => (
            <a
              className="assistant__fact out"
              key={ref.url}
              href={ref.url}
              target="_blank"
              rel="noopener noreferrer"
            >
              {ref.label}
            </a>
          ))}
        </div>
      )}
      {(answer.offerPlus || answer.showMatch) && (
        <div className="cluster">
          {answer.offerPlus && (
            <Link className="btn btn--small" href="/pricing#plus">
              Возможности «Плюс»
            </Link>
          )}
          {answer.showMatch && (
            <Link href={matchHref(item)} prefetch={false}>
              Проверить шансы по ЕГЭ
            </Link>
          )}
        </div>
      )}
    </div>
  );
}

function Dialog({
  scope,
  initial,
  compact,
}: {
  scope: string | null;
  initial: string;
  compact: boolean;
}) {
  const [history, setHistory] = useState<History>(() => storedHistory(scope));
  const [value, setValue] = useState(initial);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [modelAvailable, setModelAvailable] = useState(false);
  const [useModel, setUseModel] = useState(false);
  const input = useRef<HTMLInputElement>(null);
  const reply = useRef<HTMLDivElement>(null);
  const focusReply = useRef(false);

  useEffect(() => {
    if (!focusReply.current) return;
    focusReply.current = false;
    reply.current?.focus({ preventScroll: true });
    reply.current?.scrollIntoView({ block: "start" });
  }, [history]);

  function save(next: History) {
    setHistory(next);
    saveHistory(scope, next);
  }

  function clear() {
    save([]);
    setError("");
    setValue("");
    setUseModel(false);
    input.current?.focus();
  }

  async function send(consult: boolean, refinement?: string) {
    const question =
      refinement || value.trim() || (consult ? "Кем мне стать?" : "");
    if (busy || !question) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/assistant", {
        method: "POST",
        headers: {
          "content-type": "application/json",
          ...(scope && scope !== "guest" ? { "x-account-id": scope } : {}),
        },
        body: JSON.stringify({
          question,
          previous: history.map((turn) => turn.question),
          consult,
          useModel: useModel && !refinement,
        }),
        signal: AbortSignal.timeout(20000),
      });
      const payload = await response.json();
      if (!response.ok) {
        setError(
          typeof payload?.error === "string"
            ? payload.error
            : "Попробуй ещё раз.",
        );
        return;
      }
      const answer = answerSchema.parse(payload.answer);
      focusReply.current = true;
      save(
        [...history, { id: crypto.randomUUID(), question, answer }].slice(
          -historyLimit,
        ),
      );
      setModelAvailable(payload.modelAvailable === true);
      setValue("");
    } catch {
      setError(
        "Не удалось получить ответ. Проверь соединение и попробуй снова.",
      );
    } finally {
      setUseModel(false);
      setBusy(false);
    }
  }

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    void send(false);
  }
  const last = history.at(-1);
  return (
    <section className="assistant" id="scout" aria-labelledby="scout-heading">
      {compact && !last ? (
        <h2 className="sr" id="scout-heading">
          Подбор со Скаутом
        </h2>
      ) : (
        <div className="assistant__title">
          <div className="with-hint">
            <h2 className="iconed" id="scout-heading">
              <Icon name="scout" />
              Подбор со Скаутом
            </h2>
            <Hint label="Как работает Скаут">
              Напиши, что тебе нравится, где хочешь учиться и какие предметы
              сдаёшь. Скаут ищет программы в каталоге и помнит последние шесть
              вопросов в этой вкладке. Источники откроются по нажатию на цифры.
            </Hint>
          </div>
          {last && (
            <button
              className="link-btn"
              type="button"
              onClick={clear}
              disabled={busy}
            >
              Очистить чат
            </button>
          )}
        </div>
      )}
      {history.length > 1 && (
        <details className="assistant__more">
          <summary>Предыдущие ответы ({history.length - 1})</summary>
          {history.slice(0, -1).map((item, i) => (
            <Turn key={i} item={item} />
          ))}
        </details>
      )}
      <div
        ref={reply}
        tabIndex={-1}
        aria-live="polite"
        aria-busy={busy}
        hidden={!last}
      >
        {last && <Turn item={last} />}
      </div>
      <form className="assistant__form" onSubmit={submit}>
        <input
          ref={input}
          className="input"
          type="text"
          maxLength={maxMessageLength}
          required
          aria-label="Вопрос Скауту"
          placeholder={
            last
              ? "Уточни свой вопрос"
              : compact
                ? "Хочу в IT, 230 баллов"
                : "Хочу стать программистом"
          }
          value={value}
          onChange={(event) => setValue(event.target.value)}
          readOnly={busy || !scope}
          autoComplete="off"
        />
        <button
          type="submit"
          className="btn"
          aria-label={compact ? "Спросить Скаута" : "Написать Скауту"}
          disabled={busy || !scope}
        >
          <span className="only-wide">
            {compact ? "Спросить Скаута" : "Написать"}
          </span>
          <Icon name={compact ? "scout" : "send"} />
        </button>
      </form>
      <div className="assistant__options">
        {!last &&
          ["Дизайн на бюджете", "Медицина в Москве", "Когда ЕГЭ 2027?"].map(
            (example) => (
              <button
                key={example}
                type="button"
                className="link-btn"
                disabled={busy || !scope}
                onClick={() => {
                  setValue(example);
                  input.current?.focus();
                }}
              >
                {example}
              </button>
            ),
          )}
        {!value &&
          last?.answer.refinements?.map((refinement) => (
            <button
              type="button"
              className="link-btn"
              key={refinement}
              disabled={busy || !scope}
              onClick={() => void send(false, refinement)}
            >
              {refinement}
            </button>
          ))}
        {(!compact || last) && (
          <button
            type="button"
            className="link-btn"
            disabled={busy || !scope}
            onClick={() => void send(true)}
          >
            Персональный разбор · Плюс
          </button>
        )}
        {modelAvailable && (
          <label className="check">
            <input
              type="checkbox"
              checked={useModel}
              disabled={busy}
              onChange={(event) => setUseModel(event.target.checked)}
            />
            Передать только этот вопрос внешней модели ИИ для подбора интересов
          </label>
        )}
      </div>
      {busy && <p role="status">Ищу программы…</p>}
      {error && (
        <p className="field__error" role="alert">
          {error}
        </p>
      )}
    </section>
  );
}

const subscribe = () => () => {};
export function Assistant({ compact = false }: { compact?: boolean }) {
  const params = useSearchParams();
  const initial = compact
    ? ""
    : (params.get("ask")?.slice(0, maxMessageLength) ?? "");
  const { deviceScope } = useUserState();
  // Session history belongs to this tab, so mount the dialog with its
  // history only after hydration. Account identity comes from the layout.
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false,
  );
  const scope = ready ? deviceScope : null;
  return (
    <Dialog
      key={JSON.stringify([scope, initial])}
      scope={scope}
      initial={initial}
      compact={compact}
    />
  );
}
