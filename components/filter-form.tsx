"use client";

import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useRef,
  useState,
  useTransition,
  type ReactNode,
} from "react";
import { Icon } from "@/components/icon";

/**
 * Форма фильтров каталога. Состояние живёт в адресе страницы: фильтрует и
 * листает сервер, ссылкой можно поделиться, «Назад» возвращает прошлый поиск.
 * Без JavaScript это обычная GET-форма с кнопкой «Показать».
 */
export function FilterForm({
  children,
  results,
  active,
  search,
  resetHref,
}: {
  /** Поля фильтров. */
  children: ReactNode;
  /** Результаты: тускнеют, пока сервер отвечает. */
  results: ReactNode;
  /** Сколько фильтров сейчас применено. */
  active: number;
  /** Строка поиска над результатами. */
  search: ReactNode;
  resetHref: string;
}) {
  const router = useRouter();
  const pathname = usePathname();
  const form = useRef<HTMLFormElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [open, setOpen] = useState(false);
  const [pending, startTransition] = useTransition();

  useEffect(
    () => () => void (timer.current && clearTimeout(timer.current)),
    [],
  );

  function submit() {
    if (!form.current) return;
    const params = new URLSearchParams();
    for (const [key, value] of new FormData(form.current))
      if (typeof value === "string" && value.trim())
        params.set(key, value.trim());
    const query = params.toString();
    startTransition(() => {
      router.push(query ? `${pathname}?${query}` : pathname, { scroll: false });
    });
  }

  return (
    <form
      ref={form}
      method="get"
      action={pathname}
      className="stack"
      onSubmit={(event) => {
        event.preventDefault();
        if (timer.current) clearTimeout(timer.current);
        submit();
        setOpen(false);
      }}
      onChange={(event) => {
        const target = event.target as HTMLElement;
        if (timer.current) clearTimeout(timer.current);
        // Text waits for a pause in typing; a choice applies at once.
        if (target instanceof HTMLInputElement && target.type === "search")
          timer.current = setTimeout(submit, 450);
        else submit();
      }}
    >
      {search}
      <div className="split split--filters">
        <div className="stack">
          <button
            type="button"
            className="btn btn--quiet filter-toggle"
            aria-expanded={open}
            aria-controls="catalog-filters"
            onClick={() => setOpen(!open)}
          >
            <Icon name="filter" />
            {open ? "Скрыть фильтры" : "Фильтры"}
            {active > 0 && <span className="top__badge">{active}</span>}
          </button>
          <div id="catalog-filters" className="filters" data-open={open}>
            {children}
            <div className="filters__foot">
              <button type="submit" className="btn btn--small">
                Показать
              </button>
              {active > 0 && (
                <a className="btn btn--quiet btn--small" href={resetHref}>
                  Сбросить
                </a>
              )}
            </div>
          </div>
          <noscript>
            <style>{`.filters[data-open="false"]{display:grid}.filter-toggle{display:none}`}</style>
          </noscript>
        </div>
        <div data-pending={pending} aria-busy={pending}>
          {results}
        </div>
      </div>
    </form>
  );
}
