import type { Funding } from "@/lib/admissions/types";

/** Основа, с которой сравниваются баллы: бюджет или платное обучение. */
export function FundingSelect({
  value,
  onChange,
}: {
  value: Funding;
  onChange: (value: Funding) => void;
}) {
  return (
    <fieldset className="stack stack--tight">
      <legend className="field__label">Основа для проверки баллов</legend>
      <div className="chips">
        {(
          [
            ["budget", "Бюджет"],
            ["paid", "Платное обучение"],
          ] as const
        ).map(([key, label]) => (
          <button
            key={key}
            type="button"
            className="chip"
            aria-pressed={value === key}
            onClick={() => onChange(key)}
          >
            {label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}
