import type { Program, University } from "@/lib/data";
import type { UniversityFactProfile } from "@/lib/university-facts";
import type { DirectoryDetails } from "@/lib/directory/model";
import type { AdmissionCampaign } from "@/lib/university-admission-campaigns";

/** One immutable editorial publication, shared by every public catalog route. */
export type CatalogSnapshot = {
  schemaVersion: 1;
  programs: Program[];
  universities: University[];
  universityFacts: UniversityFactProfile[];
  directoryDetails: DirectoryDetails[];
  admissionCampaigns: AdmissionCampaign[];
};

export type CatalogChange = {
  path: string;
  before: unknown;
  after: unknown;
  suspicious: boolean;
  /** A whole new entity: its value is read from the revision payload instead of being copied (see referenceAdditions). */
  afterInPayload?: true;
};

export class CatalogError extends Error {
  constructor(
    message: string,
    public readonly status = 400,
  ) {
    super(message);
    this.name = "CatalogError";
  }
}
