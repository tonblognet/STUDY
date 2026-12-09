"use client";

import { Icon } from "@/components/icon";

export const THEME_KEY = "postupai:theme";

/**
 * Скрипт до первой отрисовки: тема из сохранённого выбора, иначе системная.
 * Выполняется в <head>, поэтому страница не мигает другой темой.
 */
export const themeScript = `(function(){try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark")t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light";document.documentElement.dataset.theme=t}catch(e){document.documentElement.dataset.theme="light"}})()`;

/** Переключатель светлой и тёмной темы. Обе иконки в разметке, видна одна. */
export function ThemeToggle() {
  return (
    <button
      type="button"
      className="btn btn--icon theme-toggle"
      aria-label="Сменить тему: светлая или тёмная"
      onClick={() => {
        const root = document.documentElement;
        const next = root.dataset.theme === "dark" ? "light" : "dark";
        root.dataset.theme = next;
        try {
          localStorage.setItem(THEME_KEY, next);
        } catch {
          /* Тема действует до перезагрузки. */
        }
      }}
    >
      <span className="theme-toggle__to-dark">
        <Icon name="moon" />
      </span>
      <span className="theme-toggle__to-light">
        <Icon name="sun" />
      </span>
    </button>
  );
}
