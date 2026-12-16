/**
 * Иллюстрации сайта. Нарисованы в SVG тремя ролями палитры — фон,
 * нейтральный серый, акцент — через переменные темы, поэтому одна и та же
 * картинка выглядит своей и в светлой, и в тёмной теме.
 */

/** Пустой результат: лупа над пустыми строками. */
export function EmptyArt() {
  return (
    <svg
      className="art art--state"
      viewBox="0 0 200 140"
      aria-hidden="true"
      focusable="false"
    >
      {[22, 58, 94].map((y) => (
        <rect
          key={y}
          x="14"
          y={y}
          width="120"
          height="26"
          rx="9"
          fill="var(--surface)"
          stroke="var(--line)"
          strokeWidth="2"
        />
      ))}
      <rect x="26" y="31" width="52" height="8" rx="4" fill="var(--line)" />
      <rect x="26" y="67" width="70" height="8" rx="4" fill="var(--line)" />
      <rect x="26" y="103" width="40" height="8" rx="4" fill="var(--line)" />
      <circle
        cx="136"
        cy="70"
        r="34"
        fill="var(--bg)"
        stroke="var(--text)"
        strokeWidth="6"
      />
      <path
        d="m161 96 24 26"
        stroke="var(--text)"
        strokeWidth="8"
        strokeLinecap="round"
      />
      <path
        d="M122 70h28"
        stroke="var(--accent)"
        strokeWidth="6"
        strokeLinecap="round"
      />
    </svg>
  );
}

/** Страницы нет или ошибка: дверь закрыта, дорожка обрывается. */
export function ClosedDoorArt() {
  return (
    <svg
      className="art art--state"
      viewBox="0 0 200 140"
      aria-hidden="true"
      focusable="false"
    >
      <path
        d="M14 124h36M62 124h18"
        stroke="var(--line)"
        strokeWidth="6"
        strokeLinecap="round"
        strokeDasharray="2 14"
      />
      <path
        d="M104 126V30a10 10 0 0 1 10-10h54a10 10 0 0 1 10 10v96"
        fill="var(--surface)"
        stroke="var(--text)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M92 126h98"
        stroke="var(--text)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <circle cx="162" cy="78" r="6" fill="var(--accent)" />
      <path
        d="M126 44h30M126 58h18"
        stroke="var(--line)"
        strokeWidth="6"
        strokeLinecap="round"
      />
    </svg>
  );
}
