import type { Funding } from "@/lib/admissions/types";

export function FundingSelect({
  value,
  onChange,
}: {
  value: Funding;
  onChange: (value: Funding) => void;
}) {
  return (
    <label>
      Основа для проверки баллов
      <select
        value={value}
        onChange={(event) =>
          onChange(event.target.value === "paid" ? "paid" : "budget")
        }
      >
        <option value="budget">Бюджет</option>
        <option value="paid">Платное обучение</option>
      </select>
    </label>
  );
}
