import type { FactValue, Funding } from "./types";

export function scoreHistory<T extends FactValue<number>>(
  program: {
    passingHistory: T[];
    passingScoreValue: T;
    paidPassingHistory?: T[];
  },
  funding: Funding,
): T[] {
  const history =
    funding === "paid"
      ? (program.paidPassingHistory ?? [])
      : program.passingHistory;
  const legacy = program.passingScoreValue;
  const includeLegacy =
    funding === "budget" &&
    legacy.value !== null &&
    !history.some((point) => point.year === legacy.year);
  return [...history, ...(includeLegacy ? [legacy] : [])].sort(
    (a, b) => b.year - a.year,
  );
}
