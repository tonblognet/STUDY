import type { HistoricalPoint } from "@/lib/admissions/types";
import { DataStatusBadge } from "@/components/data-status";
import { Hint } from "@/components/hint";
import { formatNumber, sourceHost } from "@/lib/ui/format";

/**
 * Значения одного показателя по годам. Каждая строка — год, число и источник.
 * Неопубликованные годы не рисуются. Если значений нет, блок не выводится.
 */
export function HistoryChart({
  title,
  points,
  unit = "",
  comparable = true,
  tone,
  min = 1,
}: {
  title: string;
  points: HistoricalPoint[];
  unit?: string;
  /** false — шкалы по годам разные: значения перечисляются без столбиков. */
  comparable?: boolean;
  tone?: "budget" | "paid";
  /** Меньше стольких известных лет — блок не выводится. */
  min?: number;
}) {
  const known = points
    .filter((point) => point.value !== null)
    .sort((a, b) => b.year - a.year);
  if (known.length < Math.max(1, min)) return null;
  const max = Math.max(...known.map((point) => point.value!), 1);

  return (
    <figure className="history">
      <figcaption className="with-hint">
        <h3>{title}</h3>
        {!comparable && (
          <Hint label="Почему без графика">
            Шкалы и состав испытаний менялись: годы напрямую не сравниваются.
          </Hint>
        )}
      </figcaption>
      <ol
        className={
          comparable ? "history__rows" : "history__rows mgu-point-history"
        }
      >
        {known.map((point) => (
          <li className="history__row" key={`${point.year}-${point.sourceUrl}`}>
            <span className="history__year">{point.year}</span>
            <span className="history__bar" aria-hidden="true">
              {comparable && (
                <span
                  className={
                    tone
                      ? `history__fill history__fill--${tone}`
                      : "history__fill"
                  }
                  style={{
                    width: `${Math.max(4, Math.round((point.value! / max) * 100))}%`,
                  }}
                />
              )}
            </span>
            <span
              className={
                tone === "budget" ? "history__value mark" : "history__value"
              }
            >
              {formatNumber(point.value!)}
              {unit}
            </span>
            <span className="history__src src">
              <a href={point.sourceUrl} target="_blank" rel="noreferrer">
                {sourceHost(point.sourceUrl) ?? "источник"}
              </a>{" "}
              {point.status !== "verified" && (
                <DataStatusBadge status={point.status} />
              )}
              {(point.note || point.examScale) && (
                <Hint label={`${point.year}: примечание`}>
                  {point.examScale
                    ? `Шкала проходного балла: ${point.examScale}. `
                    : ""}
                  {point.note}
                </Hint>
              )}
            </span>
          </li>
        ))}
      </ol>
    </figure>
  );
}
