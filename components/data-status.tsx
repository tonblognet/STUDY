import { DATA_STATUS_LABELS } from "@/lib/admissions/constants";
import type { DataStatus, SourcedValue } from "@/lib/admissions/types";
import { Hint } from "@/components/hint";
import { Icon } from "@/components/icon";
import { formatDate } from "@/lib/ui/format";

const statusTone: Record<DataStatus, string> = {
  verified: "tag tag--ok",
  not_published: "tag",
  pending_review: "tag tag--wait",
  outdated: "tag tag--wait",
  conflicting_sources: "tag tag--bad",
  not_applicable: "tag",
};

export function DataStatusBadge({ status }: { status: DataStatus }) {
  return (
    <span className={`${statusTone[status]} data-status-${status}`}>
      {status === "verified" && <Icon name="verified" />}
      {DATA_STATUS_LABELS[status]}
    </span>
  );
}

/** Год и документ одного значения. Дата проверки — во всплывающей строке. */
export function DataSourceLink<T>({
  field,
  compact = false,
  hideStatus = false,
}: {
  field: SourcedValue<T>;
  compact?: boolean;
  hideStatus?: boolean;
}) {
  const checked = formatDate(field.checkedAt);
  return (
    <span className="src">
      {field.year},{" "}
      <a
        href={field.sourceUrl}
        target="_blank"
        rel="noreferrer"
        aria-label={`Открыть официальный источник: ${field.sourceName}`}
        title={checked ? `Проверено ${checked}` : undefined}
      >
        {compact ? "источник" : field.sourceName}
      </a>{" "}
      {!hideStatus && field.status !== "verified" && (
        <DataStatusBadge status={field.status} />
      )}
    </span>
  );
}

/**
 * Значение показывается, когда оно известно. Без значения показываются только
 * сведения: «не применяется» и расхождение источников с пояснением.
 */
export function hasSourcedValue<T>(
  field: SourcedValue<T> | undefined | null,
): field is SourcedValue<T> {
  return Boolean(
    field &&
      (field.value !== null ||
        field.status === "not_applicable" ||
        field.status === "conflicting_sources"),
  );
}

export function SourcedMetric<T>({
  label,
  field,
  format = String,
  tone,
}: {
  label: string;
  field: SourcedValue<T>;
  format?: (value: T) => string;
  tone?: "budget" | "paid" | "main";
}) {
  if (!hasSourcedValue(field)) return null;
  const mark =
    tone === "budget"
      ? "mark mark--budget"
      : tone === "paid"
        ? "mark mark--paid"
        : tone === "main"
          ? "mark"
          : undefined;
  const text =
    field.value !== null
      ? format(field.value)
      : field.status === "conflicting_sources"
        ? "Источники расходятся"
        : "Не применяется";
  const checked = formatDate(field.checkedAt);
  return (
    <div className={`fact sourced-metric-${field.status}`}>
      <dt className="fact__label">
        {label}
        {field.note && (
          <Hint label={`${label}: примечание`}>
            {field.note}
            {checked ? ` Проверено ${checked}.` : ""}
          </Hint>
        )}
      </dt>
      <dd
        className={
          text.length > 12 ? "fact__value fact__value--text" : "fact__value"
        }
      >
        <span className={mark}>{text}</span>
      </dd>
      <dd>
        <DataSourceLink field={field} hideStatus={field.value === null} />
      </dd>
    </div>
  );
}

export function CompletenessBadge({
  percent,
  missing = [],
}: {
  percent: number;
  missing?: string[];
}) {
  return (
    <div
      className="stack stack--tight"
      role="group"
      aria-label="Полнота карточки"
    >
      <p className="ledger__num">
        <b>{percent}%</b> полноты
      </p>
      <div className="meter" aria-hidden="true">
        <span className="meter__fill" style={{ width: `${percent}%` }} />
      </div>
      {missing.length > 0 && (
        <p className="src">
          Не хватает: {missing.slice(0, 3).join(", ")}
          {missing.length > 3 ? "…" : ""}
        </p>
      )}
    </div>
  );
}
