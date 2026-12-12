import type { AutoMovieArchetypeQuadrupedLead } from "../../animals/AutoMovieArchetypeQuadrupedLead";

/**
 * Authored construction choices, independent of the reference cohort's
 * traits.
 */
export interface ICreateCohortQuadrupedParams {
  /** Optional instance identity. */
  id?: string;
  /**
   * Positive complete kilograms; omission is valid only with a measured
   * bare-reference mass.
   *
   * @exclusiveMinimum 0
   */
  mass?: number;
  /** Coordinate -1..1 of the table's declared timing spread. */
  tempo?: number;
  /** Explicit physical collar/lead dimensions; absent means no lead is drawn. */
  lead?: AutoMovieArchetypeQuadrupedLead.IParams;
}
