import type { IAutoMovieFileReceipt } from "..";

/** Explicit spool identity and finite immutable frontier read budgets. */

export interface IAutoMovieRecoveryMeshFrontierInput {
  /** Exact immutable receipt of the last closed journal. */
  frontier: IAutoMovieFileReceipt;

  /** Owning spool directory. */
  directory: string;

  /** Exact source and input binding expected in every journal. */
  expectedBinding: object;

  /**
   * Positive maximum journal population.
   *
   * @exclusiveMinimum 0
   */
  maxJournals: number;

  /**
   * Positive maximum fragment population.
   *
   * @exclusiveMinimum 0
   */
  maxFragments: number;

  /**
   * Positive byte limit per journal.
   *
   * @exclusiveMinimum 0
   */
  maxJournalBytes: number;

  /**
   * Positive byte limit per fragment.
   *
   * @exclusiveMinimum 0
   */
  maxFragmentBytes: number;
}
