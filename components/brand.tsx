import Link from "next/link";

/**
 * Знак: шапочка магистра. Доска и тулья — цветом текста, кисточка — акцентом,
 * поэтому знак сам перекрашивается в светлой и тёмной теме.
 */
export function BrandMark() {
  return (
    <svg
      className="brand__mark"
      viewBox="20 52 216 156"
      width="36"
      height="26"
      aria-hidden="true"
      focusable="false"
    >
      <path
        fill="var(--accent)"
        d="M213.5 100H222.5V168H213.5ZM209 164H227L232 208H204Z"
      />
      <path
        fill="currentColor"
        d="M128 52L236 100L128 148L20 100ZM66 138L128 166L190 138V178C190 206 66 206 66 178Z"
      />
    </svg>
  );
}

export function Brand() {
  return (
    <Link href="/" className="brand" aria-label="Поступай — на главную">
      <BrandMark />
      <span className="brand__word">Поступай</span>
    </Link>
  );
}
