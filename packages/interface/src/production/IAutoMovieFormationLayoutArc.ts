import type { IAutoMovieFormationLayout } from "./IAutoMovieFormationLayout";

/** The `kind: "arc"` variant of `IAutoMovieFormationLayout`. */
export interface IAutoMovieFormationLayoutArc {
  /** Arc layout. */
  kind: "arc";

  /** Finite arc radius in meters, strictly above zero. */
  radius: number;

  /**
   * Finite covered angle, strictly above zero and at most 360 degrees.
   *
   * @maximum 360
   * @exclusiveMinimum 0
   */
  arcDegrees: number;

  /**
   * How far a member may stand off its exact slot, in meters.
   *
   * Formed troops are dressed to a tolerance, not to a lattice, and that
   * tolerance is what makes a unit read as many people holding a line rather
   * than one figure repeated on a grid. Omit it, or leave both numbers at
   * zero, for exact geometry.
   *
   * Deviation is regenerated from the formation seed and slot index without a
   * stored per-member displacement. Complete placement additionally depends
   * on layout, heading, terrain and numeric implementation; seeded replay is
   * not an independently verified cross-host crowd-byte certificate.
   */
  dressing?: IAutoMovieFormationLayout.IArcDressing;
}
