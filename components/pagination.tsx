import Link from "next/link";

/** Страницы результата: первая, последняя и соседние с текущей. */
export function Pagination({
  page,
  pages,
  href,
  label = "Страницы результатов",
}: {
  page: number;
  pages: number;
  href: (page: number) => string;
  label?: string;
}) {
  if (pages <= 1) return null;
  const shown = [
    ...new Set(
      [1, page - 1, page, page + 1, pages].filter(
        (value) => value >= 1 && value <= pages,
      ),
    ),
  ].sort((a, b) => a - b);
  return (
    <nav className="pager" aria-label={label}>
      {page > 1 ? (
        <Link
          className="pager__link pager__link--step"
          href={href(page - 1)}
          rel="prev"
          scroll
        >
          Назад
        </Link>
      ) : null}
      {shown.map((value, index) => (
        <span key={value} className="cluster">
          {index > 0 && value - shown[index - 1] > 1 && (
            <span className="pager__gap" aria-hidden="true">
              …
            </span>
          )}
          <Link
            className="pager__link"
            href={href(value)}
            aria-current={value === page ? "page" : undefined}
            aria-label={`Страница ${value}`}
          >
            {value}
          </Link>
        </span>
      ))}
      {page < pages ? (
        <Link
          className="pager__link pager__link--step"
          href={href(page + 1)}
          rel="next"
        >
          Дальше
        </Link>
      ) : null}
    </nav>
  );
}
