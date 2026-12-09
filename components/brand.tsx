import Link from "next/link";

/** Знак: буква «П» как дверной проём на плашке акцентного цвета. */
export function BrandMark() {
  return (
    <svg
      className="brand__mark"
      viewBox="0 0 28 28"
      width="28"
      height="28"
      aria-hidden="true"
      focusable="false"
    >
      <rect width="28" height="28" rx="8" fill="var(--accent)" />
      <path
        d="M8.5 20.5V8.5h11v12"
        fill="none"
        stroke="var(--on-accent)"
        strokeWidth="3.2"
        strokeLinecap="round"
        strokeLinejoin="round"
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
