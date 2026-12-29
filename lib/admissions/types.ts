export type DataStatus =
  | "verified"
  | "not_published"
  | "pending_review"
  | "outdated"
  | "conflicting_sources"
  | "not_applicable";

export const SOURCE_KINDS = [
  "html",
  "pdf",
  "xlsx",
  "csv",
  "docx",
  "doc",
] as const;
export type SourceKind = (typeof SOURCE_KINDS)[number];

export type SourcedValue<T> = {
  value: T | null;
  year: number;
  status: DataStatus;
  sourceKind?: SourceKind;
  sourceUrl: string;
  sourceName: string;
  sourceDocumentTitle?: string;
  sourcePage?: number;
  sourceSheet?: string;
  sourceRange?: string;
  sourceSection?: string;
  retrievedAt: string;
  checkedAt: string;
  checkedBy: string;
  nextReviewAt?: string;
  note?: string;
};

export type FactValue<T> = Pick<SourcedValue<T>, "value" | "year" | "status">;

export type ExamRequirement = {
  id: string;
  subjects: string[];
  foreignLanguages?: string[];
  minimum: SourcedValue<number>;
  subjectMinimums?: Record<string, SourcedValue<number>>;
  paidSubjectMinimums?: Record<string, SourcedValue<number>>;
  required: boolean;
  label: string;
};

export type HistoricalPoint = SourcedValue<number> & { examScale?: number };
export type Funding = "budget" | "paid";

export type AdditionalExam = {
  id: string;
  title: SourcedValue<string>;
  minimum: SourcedValue<number>;
  paidMinimum?: SourcedValue<number>;
  maximum: SourcedValue<number>;
};

export type ProgramTrust = {
  dataYear: number;
  status: DataStatus;
  completeness: number;
  checkedAt: string;
  checkedBy: string;
  nextReviewAt?: string;
  sourceName: string;
  sourceDocumentTitle?: string;
  sourcePage?: number;
  sourceSection?: string;
  note?: string;
};

export type ScoreSet = {
  id: string;
  name: string;
  scores: Record<string, number>;
  foreignLanguage?: string;
  individualAchievements: number;
  dviScore?: number;
  /** Legacy single score is usable only when explicitly scoped to a program. */
  dviProgramSlug?: string;
  additionalExamScores?: Record<string, number>;
  updatedAt: string;
};

export type MatchCategory =
  | "high"
  | "competitive"
  | "ambitious"
  | "insufficient";

export type MatchResult = {
  eligibility: "eligible" | "ineligible" | "unknown";
  blockers: string[];
  requirementsMissing: string[];
  comparisonMissing: string[];
  category: MatchCategory;
  consideredScore: number | null;
  funding: Funding;
  referenceYear: number | null;
  passingScore: number | null;
  margin: number | null;
  trend: number | null;
  reasons: string[];
  missing: string[];
};
