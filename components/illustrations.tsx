/**
 * Иллюстрации сайта. Нарисованы в SVG тремя ролями палитры — фон,
 * нейтральный серый, акцент — через переменные темы, поэтому одна и та же
 * картинка выглядит своей и в светлой, и в тёмной теме.
 */

/** Главная: строки списка ступенями поднимаются к открытой двери. */
export function HeroArt() {
  const rows = [
    { x: 24, y: 318, w: 330 },
    { x: 64, y: 248, w: 300 },
    { x: 104, y: 178, w: 268 },
    { x: 144, y: 108, w: 228 },
  ];
  return (
    <svg
      className="art art--hero"
      viewBox="0 0 520 420"
      role="img"
      aria-label="Строки списка поступающих ступенями ведут к открытой двери"
    >
      <path
        d="M52 78 108 52l56 26-56 26-56-26Z"
        fill="none"
        stroke="var(--text)"
        strokeWidth="5"
        strokeLinejoin="round"
      />
      <path
        d="M76 92v26c9 9 20 13 32 13s23-4 32-13V92M164 78v34"
        fill="none"
        stroke="var(--text)"
        strokeWidth="5"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="384"
        y="68"
        width="92"
        height="318"
        rx="6"
        fill="var(--accent)"
      />
      <path
        d="M372 388V70a14 14 0 0 1 14-14h88a14 14 0 0 1 14 14v318"
        fill="none"
        stroke="var(--text)"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path
        d="M20 388h480"
        stroke="var(--line)"
        strokeWidth="4"
        strokeLinecap="round"
      />
      {rows.map((row, index) => {
        const chosen = index === 2;
        return (
          <g key={row.y}>
            <rect
              x={row.x}
              y={row.y}
              width={row.w}
              height="58"
              rx="14"
              fill="var(--surface)"
              stroke={chosen ? "var(--accent)" : "var(--line)"}
              strokeWidth={chosen ? 4 : 2}
            />
            <circle
              cx={row.x + 32}
              cy={row.y + 29}
              r="13"
              fill={chosen ? "var(--accent)" : "var(--surface-2)"}
            />
            {chosen && (
              <path
                d={`m${row.x + 26} ${row.y + 29.5} 4.5 4.5 8-8.5`}
                fill="none"
                stroke="var(--on-accent)"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            )}
            <rect
              x={row.x + 58}
              y={row.y + 18}
              width={row.w * 0.4}
              height="9"
              rx="4.5"
              fill="var(--muted)"
            />
            <rect
              x={row.x + 58}
              y={row.y + 34}
              width={row.w * 0.24}
              height="7"
              rx="3.5"
              fill="var(--line)"
            />
            <rect
              x={row.x + row.w - 66}
              y={row.y + 17}
              width="48"
              height="24"
              rx="12"
              fill={chosen ? "var(--accent)" : "var(--surface-2)"}
            />
          </g>
        );
      })}
    </svg>
  );
}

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
