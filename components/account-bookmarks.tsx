"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useUserState } from "@/components/user-state-provider";
import {
  bookmarkHref,
  bookmarkKey,
  searchTitle,
  type Bookmark,
} from "@/lib/user-state/bookmarks";
import { readHistory, writeHistory } from "@/lib/user-state/search-history";

const groups = [
  ["university", "Вузы"],
  ["direction", "Направления"],
  ["search", "Сохранённые поиски"],
] as const;

function itemName(item: Bookmark) {
  switch (item.kind) {
    case "university":
      return item.title;
    case "direction":
      return `${item.code} · ${item.title}`;
    case "search":
      return searchTitle(item.href);
  }
}

function History({ scope }: { scope: string }) {
  const [history, setHistory] = useState(() => readHistory(scope));
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    const refresh = () => setHistory(readHistory(scope));
    window.addEventListener("storage", refresh);
    return () => window.removeEventListener("storage", refresh);
  }, [scope]);
  function remove(href?: string) {
    const next = href
      ? readHistory(scope).filter((entry) => entry !== href)
      : [];
    const ok = writeHistory(scope, next);
    setFailed(!ok);
    if (ok) setHistory(next);
  }
  if (!history.length) return null;
  return (
    <div className="stack stack--tight">
      <div className="section__head">
        <h2>Недавние поиски</h2>
        <button type="button" className="link-btn" onClick={() => remove()}>
          Очистить историю
        </button>
      </div>
      <p className="ledger__note">Только в этом браузере</p>
      {failed && <p role="alert">Браузер не смог очистить историю.</p>}
      <ul className="ledger">
        {history.map((href) => {
          const label = searchTitle(href);
          return (
            <li className="ledger__row" key={href}>
              <Link className="bookmarks__item" href={href} prefetch={false}>
                {label}
              </Link>
              <button
                type="button"
                className="link-btn"
                aria-label={`Удалить из истории. ${label}`}
                onClick={() => remove(href)}
              >
                Удалить
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function AccountBookmarks() {
  const { bookmarks = [], toggleBookmark, deviceScope, error } = useUserState();
  if (!deviceScope) return null;
  return (
    <div className="bookmarks">
      {groups.map(([kind, heading]) => {
        const items = bookmarks.filter((item) => item.kind === kind);
        if (!items.length) return null;
        return (
          <div className="stack stack--tight" key={kind}>
            <h2>
              {heading}
              <span className="section__count">{items.length}</span>
            </h2>
            <ul className="ledger">
              {items.map((item) => {
                const label = itemName(item);
                return (
                  <li className="ledger__row" key={bookmarkKey(item)}>
                    <Link
                      className="bookmarks__item"
                      href={bookmarkHref(item)}
                      prefetch={false}
                    >
                      {label}
                    </Link>
                    <button
                      type="button"
                      className="link-btn"
                      disabled={Boolean(error)}
                      aria-label={`Удалить из сохранённого. ${label}`}
                      onClick={() => toggleBookmark(item)}
                    >
                      Удалить
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>
        );
      })}
      <History key={deviceScope} scope={deviceScope} />
    </div>
  );
}
