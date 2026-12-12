import type { IAutoMovieConstructionSplitBandTrace } from "./IAutoMovieConstructionSplitBandTrace";

/** The `kind: "local-pass"` variant of `Event`. */
export interface IAutoMovieConstructionSplitBandTraceEventLocalPass {
  /** Discriminator: one pass of the local scale field. */
  kind: "local-pass";

  /**
   * The pass's index, from 0.
   *
   * @minimum 0
   * @multipleOf 1
   */
  pass: number;

  /** The indices of the backward columns. */
  backward: number[];

  /** Each column's own log target at the pass's start. */
  own: IAutoMovieConstructionSplitBandTrace.ITarget[];

  /**
   * Each column's log target at the pass's start, lowered wherever the
   * smoothing carried the field above the column's own.
   */
  goal: IAutoMovieConstructionSplitBandTrace.ITarget[];

  /**
   * Each column's log envelope: the least of every goal raised by the slope
   * over its distance around the band, at most zero.
   */
  envelope: number[];

  /** Each column's envelope after Gaussian smoothing, log scale. */
  smooth: number[];

  /** Each column's ribbon scale, the exponential of `smooth`. */
  field: number[];

  /** The target changes the pass made. */
  adjustments: IAutoMovieConstructionSplitBandTrace.IAdjustment[];

  /** Whether the pass changed no target, so its field is the result. */
  settled: boolean;
}
