"use client";

import { useId, useRef, type ReactNode } from "react";
import { Icon } from "@/components/icon";

/**
 * Подсказка: кружок с вопросом. Пояснение открывается по наведению, фокусу
 * и касанию и не выходит за край окна.
 */
export function Hint({
  children,
  label = "Подсказка",
  align = "start",
}: {
  children: ReactNode;
  label?: string;
  align?: "start" | "end";
}) {
  const id = useId();
  const pop = useRef<HTMLSpanElement>(null);

  function place() {
    const node = pop.current;
    if (!node) return;
    node.style.setProperty("--hint-shift", "0px");
    const rect = node.getBoundingClientRect();
    if (!rect.width) return;
    const edge = 12;
    const viewport = document.documentElement.clientWidth;
    let shift = 0;
    if (rect.right > viewport - edge) shift = viewport - edge - rect.right;
    if (rect.left + shift < edge) shift = edge - rect.left;
    node.style.setProperty("--hint-shift", `${Math.round(shift)}px`);
  }

  function open() {
    place();
    requestAnimationFrame(place);
  }

  return (
    <span
      className={align === "end" ? "hint hint--end" : "hint"}
      onPointerEnter={open}
      onFocus={open}
    >
      <button
        type="button"
        className="hint__btn"
        aria-label={label}
        aria-describedby={id}
        onKeyDown={(event) => {
          if (event.key === "Escape") event.currentTarget.blur();
        }}
      >
        <Icon name="info" />
      </button>
      <span role="tooltip" id={id} className="hint__pop" ref={pop}>
        {children}
      </span>
    </span>
  );
}
