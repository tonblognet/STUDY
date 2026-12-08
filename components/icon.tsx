const paths = {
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
  close: <path d="M6 6l12 12M18 6 6 18" />,
  plus: <path d="M12 5v14M5 12h14" />,
} as const;

export type IconName = keyof typeof paths;

/** Decorative line icon; the accessible name always comes from nearby text. */
export function Icon({ name }: { name: IconName }) {
  return (
    <svg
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
