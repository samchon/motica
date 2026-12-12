import type { IAutoMovieAnalysisTarget } from "./IAutoMovieAnalysisTarget";

/**
 * Everything one ventilation study is configured with.
 *
 * Throws on a blank id, subject or revision, a non-positive volume, a negative
 * flow, a non-integer or negative occupancy, a negative carbon dioxide input,
 * or a malformed target.
 */
export interface IAutoMovieSpaceAirRequest {
  /** Stable run identity; non-blank. */
  id: string;

  /** Logical space being ventilated; non-blank. */
  subject: string;

  /** Design revision being read; non-blank. */
  inputRevision: string;

  /**
   * Space volume in m^3; strictly positive.
   *
   * @exclusiveMinimum 0
   */
  volume: number;

  /**
   * Mechanical outdoor-air supply in m^3/s, at or above zero, or `null` when
   * none is declared.
   */
  supplyFlow: number | null;

  /**
   * Design occupant count; a whole number at or above zero, where zero makes
   * the per-person rate a gap.
   *
   * @minimum 0
   * @multipleOf 1
   */
  occupants: number;

  /** Carbon dioxide one occupant generates, in m^3/s; at or above zero. */
  occupantCarbonDioxide: number;

  /** Outdoor carbon dioxide concentration in ppm; at or above zero. */
  outdoorCarbonDioxide: number;

  /** Targets the production declares for this study. */
  targets: readonly IAutoMovieAnalysisTarget[];
}
