import { formatDate, sourceHost } from "@/lib/ui/format";

/**
 * Год и источник одного значения. Ставится рядом с каждым фактом; если
 * адрес источника некорректен, показывается только год.
 */
export function SourceLine({
  year,
  url,
  label,
  checkedAt,
  prefix,
}: {
  year?: number | null;
  url?: string | null;
  /** Название документа; по умолчанию — домен источника. */
  label?: string | null;
  checkedAt?: string | null;
  prefix?: string;
}) {
  const host = sourceHost(url);
  const checked = formatDate(checkedAt);
  if (!year && !host) return null;
  return (
    <p className="src">
      {prefix ? `${prefix} ` : null}
      {year ? `${year} год` : null}
      {year && host ? ", " : null}
      {host && (
        <a href={url!} target="_blank" rel="noreferrer">
          {label ?? host}
        </a>
      )}
      {checked ? `, проверено ${checked}` : null}
    </p>
  );
}
