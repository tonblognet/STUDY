/**
 * Собственный набор линейных иконок: сетка 24, толщина 1.8, скруглённые
 * концы. Цвет берётся из текста, поэтому иконки сами подстраиваются под
 * светлую и тёмную темы. Эмодзи и символы-стрелки в интерфейсе не используются.
 */
const paths = {
  scout: (
    <>
      <circle cx="12" cy="12" r="9.5" />
      <path d="m17 7-3 7-7 3 3-7 7-3Zm-7 3 4 4" />
    </>
  ),
  send: <path d="M21 3 3 10.2 11 13l2.8 8L21 3ZM11 13 21 3" />,
  forward: <path d="M4 12h16m-7-7 7 7-7 7" />,
  down: <path d="M12 3v18m-7-7 7 7 7-7" />,
  open: <path d="M5 19 19 5H6m13 0v13" />,
  search: (
    <>
      <circle cx="11" cy="11" r="6.5" />
      <path d="m16 16 4.5 4.5" />
    </>
  ),
  university: (
    <>
      <path d="M3 9.5 12 4l9 5.5" />
      <path d="M5 10v8M9.5 10v8M14.5 10v8M19 10v8M3.5 20h17" />
    </>
  ),
  college: (
    <>
      <path d="M4 20V8l8-4 8 4v12" />
      <path d="M9.5 20v-5h5v5M9 10.5h6" />
    </>
  ),
  chances: (
    <>
      <path d="M4 19h16" />
      <path d="M6.5 19v-5M12 19V6M17.5 19v-9" />
    </>
  ),
  compare: (
    <>
      <path d="M12 4v16M6 20h12" />
      <path d="M5 8h14M5 8l-2.5 6a3 3 0 0 0 5 0L5 8ZM19 8l-2.5 6a3 3 0 0 0 5 0L19 8Z" />
    </>
  ),
  user: (
    <>
      <circle cx="12" cy="8.5" r="3.5" />
      <path d="M5 20c.8-3.6 3.5-5.5 7-5.5s6.2 1.9 7 5.5" />
    </>
  ),
  filter: <path d="M4 6h16M7 12h10M10 18h4" />,
  bookmark: <path d="M7 4h10v16l-5-4-5 4V4Z" />,
  check: <path d="m5 12.5 4.5 4.5L19 7.5" />,
  verified: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="m8.2 12.3 2.6 2.6 5-5.2" />
    </>
  ),
  close: <path d="M6 6l12 12M18 6 6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
  info: (
    <>
      <circle cx="12" cy="12" r="8.5" />
      <path d="M9.6 9.6a2.5 2.5 0 1 1 3.6 2.2c-.8.4-1.2.9-1.2 1.7" />
      <path d="M12 16.6v.1" />
    </>
  ),
  external: (
    <>
      <path d="M13 5h6v6M19 5l-8 8" />
      <path d="M17 14v4a1 1 0 0 1-1 1H6a1 1 0 0 1-1-1V8a1 1 0 0 1 1-1h4" />
    </>
  ),
  source: (
    <>
      <path d="M7 3.5h7l4 4V20a.5.5 0 0 1-.5.5h-10A.5.5 0 0 1 7 20V3.5Z" />
      <path d="M14 3.5V8h4M10 12.5h5M10 16h5" />
    </>
  ),
  sun: (
    <>
      <circle cx="12" cy="12" r="3.8" />
      <path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M18.4 5.6 17 7M7 17l-1.4 1.4" />
    </>
  ),
  moon: <path d="M19.5 14.2A7.8 7.8 0 0 1 9.8 4.5a7.8 7.8 0 1 0 9.7 9.7Z" />,
  pin: (
    <>
      <path d="M12 21s6.5-5.7 6.5-11A6.5 6.5 0 0 0 5.5 10c0 5.3 6.5 11 6.5 11Z" />
      <circle cx="12" cy="10" r="2.3" />
    </>
  ),
  phone: (
    <path d="M6.5 4h3l1.5 4-2 1.3a11 11 0 0 0 5.7 5.7l1.3-2 4 1.5v3a1.5 1.5 0 0 1-1.6 1.5A16 16 0 0 1 5 5.6 1.5 1.5 0 0 1 6.5 4Z" />
  ),
  mail: (
    <>
      <rect x="3.5" y="5.5" width="17" height="13" rx="2" />
      <path d="m4.5 7.5 7.5 5.5 7.5-5.5" />
    </>
  ),
  calendar: (
    <>
      <rect x="4" y="5.5" width="16" height="14.5" rx="2" />
      <path d="M4 10h16M8.5 3.5v4M15.5 3.5v4" />
    </>
  ),
  /* Уровни образования */
  bachelor: (
    <>
      <path d="M5 5.5A1.5 1.5 0 0 1 6.5 4H19v13H6.5A1.5 1.5 0 0 0 5 18.5v-13Z" />
      <path d="M5 18.5A1.5 1.5 0 0 0 6.5 20H19M9 8h6M9 11.5h4" />
    </>
  ),
  specialist: (
    <>
      <path d="m12 3.5 8.5 4.5-8.5 4.5L3.5 8 12 3.5Z" />
      <path d="m3.5 12 8.5 4.5 8.5-4.5M3.5 16l8.5 4.5 8.5-4.5" />
    </>
  ),
  master: (
    <>
      <path d="M2.5 9.5 12 5l9.5 4.5L12 14 2.5 9.5Z" />
      <path d="M6.5 11.7V16c1.4 1.3 3.3 2 5.5 2s4.1-.7 5.5-2v-4.3M21.5 9.5V15" />
    </>
  ),
  postgraduate: (
    <>
      <path d="M9.5 3.5h5M10.5 3.5V9l-5.2 8.6A1.6 1.6 0 0 0 6.7 20h10.6a1.6 1.6 0 0 0 1.4-2.4L13.5 9V3.5" />
      <path d="M8 15h8" />
    </>
  ),
  residency: (
    <>
      <path d="M6 4v5a4 4 0 0 0 8 0V4M5 4h2M13 4h2" />
      <path d="M10 13v2.5a4.5 4.5 0 0 0 9 0V14" />
      <circle cx="19" cy="12" r="2" />
    </>
  ),
  vocational: (
    <>
      <path d="M14.5 6.5a4 4 0 0 0 5 5L11 20a2.1 2.1 0 0 1-3-3l8.5-8.5" />
      <path d="M14.5 6.5 17 4l3 3-2.5 2.5" />
    </>
  ),
  other: (
    <>
      <rect x="4" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="4" width="6.5" height="6.5" rx="1.5" />
      <rect x="4" y="13.5" width="6.5" height="6.5" rx="1.5" />
      <rect x="13.5" y="13.5" width="6.5" height="6.5" rx="1.5" />
    </>
  ),
  tracker: (
    <>
      <path d="M5 6.5h2M5 12h2M5 17.5h2" />
      <path d="M10 6.5h9M10 12h9M10 17.5h6" />
    </>
  ),
} as const;

export type IconName = keyof typeof paths;

/** Декоративная иконка; доступное имя всегда даёт соседний текст. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg
      className="icon"
      viewBox="0 0 24 24"
      width="24"
      height="24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      focusable="false"
    >
      {paths[name]}
    </svg>
  );
}
