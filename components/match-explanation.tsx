import type { MatchResult } from "@/lib/admissions/types";
import { ELIGIBILITY_LABELS, MATCH_LABELS } from "@/lib/admissions/constants";

export function MatchExplanation({ match }: { match: MatchResult }) {
  const gaps = [...match.blockers, ...match.requirementsMissing];
  return (
    <div className="stack stack--tight">
      <p>
        <strong>{ELIGIBILITY_LABELS[match.eligibility]}</strong>
      </p>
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
      <p>
        <strong>{MATCH_LABELS[match.category]}</strong>
      </p>
      {match.comparisonMissing.length > 0 && (
        <ul className="bullets">
          {match.comparisonMissing.map((reason) => (
            <li key={reason}>{reason}</li>
          ))}
        </ul>
      )}
    </div>
  );
}
