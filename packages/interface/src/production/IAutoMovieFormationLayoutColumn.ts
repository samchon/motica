import type { IAutoMovieFormationLayout } from "./IAutoMovieFormationLayout";

/** The `kind: "column"` variant of `IAutoMovieFormationLayout`. */
export interface IAutoMovieFormationLayoutColumn {
  /** March column enumerated through ranks before advancing a file. */
  kind: "column";

  /**
   * Integer ranks from 1 through count.
   *
   * @minimum 1
   * @multipleOf 1
   */
  ranks: number;

  /**
   * Integer files from 1 through count; ranks times files covers count.
   *
   * @minimum 1
   * @multipleOf 1
   */
  files: number;

  /** Finite inter-slot spacing in meters, strictly above zero. */
  spacing: IAutoMovieFormationLayout.IColumnSpacing;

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
  dressing?: IAutoMovieFormationLayout.IColumnDressing;
}
