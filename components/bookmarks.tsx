"use client";

import { useEffect, useState } from "react";
import { Icon } from "@/components/icon";
import { useUserState } from "@/components/user-state-provider";
import {
  bookmarkKey,
  directionCodes,
  isCatalogSearch,
  type Bookmark,
} from "@/lib/user-state/bookmarks";
import { rememberSearch } from "@/lib/user-state/search-history";

function BookmarkToggle({
  item,
  label,
  active,
  detail,
}: {
  item: Bookmark;
  label: string;
  active: string;
  detail?: string;
}) {
  const { bookmarks, toggleBookmark, storageMode, error } = useUserState();
  const [full, setFull] = useState(false);
  const key = bookmarkKey(item);
  const saved = Boolean(bookmarks?.some((entry) => bookmarkKey(entry) === key));
  const text = saved ? active : label;
  return (
    <>
      <button
        type="button"
        className="bookmark"
        aria-label={detail ? `${text}. ${detail}` : text}
        aria-pressed={saved}
        title={saved ? "Убрать из сохранённого" : undefined}
        disabled={
          storageMode === "loading" ||
          storageMode === "unavailable" ||
          Boolean(error)
        }
        onClick={() => setFull(!toggleBookmark(item))}
      >
        <Icon name="bookmark" />
        {text}
      </button>
      {full && (
        <span className="src" role="status">
          Лимит закладок. Удали лишние в разделе «Сохранённое».
        </span>
      )}
    </>
  );
}

export function UniversityBookmark({
  slug,
  title,
}: {
  slug: string;
  title: string;
}) {
  return (
    <BookmarkToggle
      item={{ kind: "university", slug, title }}
      label="Сохранить вуз"
      active="Вуз сохранён"
      detail={title}
    />
  );
}

export function DirectionBookmark({
  code,
  title,
}: {
  code?: string | null;
  title: string;
}) {
  const codes = directionCodes(code ?? "");
  return codes.map((value) => (
    <BookmarkToggle
      key={value}
      item={{ kind: "direction", code: value, title }}
      label={
        codes.length === 1 ? "Сохранить направление" : `Сохранить ${value}`
      }
      active={
        codes.length === 1 ? "Направление сохранено" : `${value} сохранено`
      }
      detail={`${value} · ${title}`}
    />
  ));
}

export function SearchBookmark({ href }: { href: string }) {
  const { deviceScope } = useUserState();
  useEffect(() => {
    if (deviceScope) rememberSearch(deviceScope, href);
  }, [deviceScope, href]);
  if (!isCatalogSearch(href)) return null;
  return (
    <BookmarkToggle
      key={href}
      item={{ kind: "search", href }}
      label="Сохранить поиск"
      active="Поиск сохранён"
    />
  );
}
