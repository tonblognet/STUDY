import { FOREIGN_LANGUAGES } from "@/lib/admissions/constants";

export function ForeignLanguageSelect({
  value,
  onChange,
}: {
  value?: string;
  onChange: (language?: string) => void;
}) {
  return (
    <label className="field">
      <span className="field__label">Язык ЕГЭ</span>
      <select
        className="select"
        value={value ?? ""}
        onChange={(event) => onChange(event.target.value || undefined)}
      >
        <option value="">Выбери язык</option>
        {FOREIGN_LANGUAGES.map((language) => (
          <option key={language}>{language}</option>
        ))}
      </select>
    </label>
  );
}
