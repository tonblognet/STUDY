"use client";

import Link from "next/link";
import { useUserState } from "@/components/user-state-provider";
import type { Program } from "@/lib/data";

type SavedProgram = Pick<
  Program,
  "id" | "slug" | "title" | "universityShort" | "code"
> & { nextYear?: number };

export function AccountSavedPrograms({
  programs,
}: {
  programs: SavedProgram[];
}) {
  const {
    favoriteIds,
    comparisonIds,
    toggleFavorite,
    removeFromComparison,
    storageMode,
    error,
  } = useUserState();
  const favorites = favoriteIds.map((id) => ({
    id,
    program: programs.find((program) => program.id === id),
  }));
  const comparison = comparisonIds.map((id) => ({
    id,
    program: programs.find((program) => program.id === id),
  }));
  const loading = storageMode === "loading";
  const unavailable = storageMode === "unavailable";
  const cannotChange = loading || unavailable || Boolean(error);

  const lists = [
    {
      key: "favorites",
      title: "Избранное",
      rows: favorites,
      remove: toggleFavorite,
      from: "избранного",
      loadingText: "Загружаем избранное…",
      failed:
        "Не удалось получить избранное. Попробуй загрузить данные ещё раз.",
      empty: "Нажми «Избранное» в поиске или на странице программы.",
      href: "/programs",
      action: "Найти программу",
    },
    {
      key: "comparison",
      title: "Сравнение",
      rows: comparison,
      remove: removeFromComparison,
      from: "сравнения",
      loadingText: "Загружаем сравнение…",
      failed:
        "Не удалось получить сравнение. Попробуй загрузить данные ещё раз.",
      empty:
        "Выбери хотя бы две программы, чтобы увидеть различия в одной таблице.",
      href: "/compare",
      action: "Открыть сравнение",
    },
  ];

  return (
    <section className="stack" aria-labelledby="saved-programs-title">
      <div className="section__head">
        <h2 id="saved-programs-title">Сохранённые программы</h2>
        <span className="tag">
          {storageMode === "account"
            ? "В аккаунте"
            : storageMode === "local"
              ? "На устройстве"
              : unavailable
                ? "Хранилище недоступно"
                : "Загрузка…"}
        </span>
      </div>
      <div className="cols">
        {lists.map((list) => (
          <article className="stack stack--tight" key={list.key}>
            <h3>
              {list.title}
              <span className="section__count">{list.rows.length}</span>
            </h3>
            {loading ? (
              <p role="status">{list.loadingText}</p>
            ) : unavailable ? (
              <p className="note note--alert">{list.failed}</p>
            ) : list.rows.length ? (
              <ul className="ledger">
                {list.rows.map(({ id, program }) => (
                  <li className="ledger__row saved__row" key={id}>
                    <div className="stack stack--tight">
                      {program ? (
                        <>
                          <Link
                            className="ledger__title"
                            href={`/programs/${program.slug}`}
                          >
                            {program.title}
                          </Link>
                          <span className="ledger__meta">
                            <b>{program.universityShort}</b>
                            <span>{program.code}</span>
                            {program.nextYear && (
                              <Link
                                href={`/programs/${program.slug}#next-intake`}
                              >
                                Приём {program.nextYear}
                              </Link>
                            )}
                          </span>
                        </>
                      ) : (
                        <>
                          <strong>
                            Программа отсутствует в текущем каталоге
                          </strong>
                          <span className="src">Сохранённый ключ: {id}</span>
                        </>
                      )}
                    </div>
                    <button
                      type="button"
                      className="link-btn"
                      onClick={() => list.remove(id)}
                      disabled={cannotChange}
                      aria-label={`Удалить ${program?.title ?? id} из ${list.from}`}
                    >
                      Удалить
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ledger__note">{list.empty}</p>
            )}
            <p>
              <Link className="btn btn--quiet btn--small" href={list.href}>
                {list.action}
              </Link>
            </p>
          </article>
        ))}
      </div>
    </section>
  );
}
