import type { IAutoMovieCliCandidateRecord } from "../../candidate/IAutoMovieCliCandidateRecord";
import type { ICandidateSource } from "./ICandidateSource";

/** Present the first candidate of one output from its file. */
export interface ICandidatePresentCommand {
  type: "present";

  /** The commissioned output's name. */
  output: string;

  /** Where the presented bytes come from. */
  source: ICandidateSource;

  /** The director's own observation of the candidate. */
  observed: IAutoMovieCliCandidateRecord.IObservation;

  /** The director's recorded decision. */
  decision: string;

  /** Evidence still unresolved at presentation. */
  unresolved: string[];

  /** Recorded cost of producing the candidate; null when unrecorded. */
  cost: IAutoMovieCliCandidateRecord.ICost | null;

  /**
   * ISO 8601 UTC instant of presentation.
   *
   * @format date-time
   */
  at: string;
}
