import type { MatchResult } from "@/lib/admissions/types";

/** Причины результата: чего не хватает и что учтено. Вердикт выводит родитель. */
export function MatchExplanation({ match }: { match: MatchResult }) {
  const gaps = [
    ...match.blockers,
    ...match.requirementsMissing,
    ...match.comparisonMissing,
  ];
  if (!gaps.length && !match.reasons.length) return null;
  return (
    <div className="stack stack--tight">
      {gaps.length > 0 && (
        <ul className="bullets">
          {gaps.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
      {match.reasons.map((reason) => (
        <p className="ledger__note" key={reason}>
          {reason}
        </p>
      ))}
    </div>
  );
}
