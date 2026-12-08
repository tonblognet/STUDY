import type { HistoricalPoint } from "@/lib/admissions/types";
import { DataStatusBadge } from "@/components/data-status";
import { formatNumber, sourceHost } from "@/lib/ui/format";

/**
 * Значения одного показателя по годам. Каждая строка — год, число и источник.
 * Неопубликованные годы не рисуются и не соединяются линией. Если значений
 * нет вовсе, блок не выводится.
 */
export function HistoryChart({
  title,
  points,
  unit = "",
  warning = true,
  comparable = true,
  archiveDescription,
  tone,
}: {
  title: string;
  points: HistoricalPoint[];
  unit?: string;
  warning?: boolean;
  comparable?: boolean;
  archiveDescription?: string;
  tone?: "budget" | "paid";
}) {
  const known = points
    .filter((point) => point.value !== null)
    .sort((a, b) => b.year - a.year);
  if (!known.length) return null;
  const max = Math.max(...known.map((point) => point.value!), 1);
  const first = known.at(-1)!.value!;
  const last = known[0].value!;
  const delta = known.length > 1 ? last - first : null;
  const description =
    delta === null
      ? "Опубликован один год: о тренде судить рано."
      : delta === 0
        ? "Опубликованные значения не изменились."
        : `За доступный период значение ${delta > 0 ? "выросло" : "снизилось"} на ${formatNumber(Math.abs(delta))}${unit}.`;

  return (
    <figure className="history">
      <figcaption className="history__cap">
        <h3>{title}</h3>
        <p className="ledger__note">
          {comparable
            ? description
            : (archiveDescription ??
              "Шкалы и состав испытаний менялись: прямое сравнение и тренд не рассчитываются.")}
        </p>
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
            <span className="history__value">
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
              {point.examScale
                ? ` шкала проходного балла: ${point.examScale}`
                : ""}
              {point.note ? ` ${point.note}` : ""}
            </span>
          </li>
        ))}
      </ol>
      {warning && (
        <p className="src">
          Значения прошлых лет помогают оценить конкурс, но не гарантируют
          результат будущей кампании.
        </p>
      )}
    </figure>
  );
}
