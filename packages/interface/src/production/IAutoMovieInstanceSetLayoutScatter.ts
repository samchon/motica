import type { IAutoMovieHeightRule } from "../geometry/IAutoMovieHeightRule";

/** The `kind: "scatter"` variant of `IAutoMovieInstanceSetLayout`. */
export interface IAutoMovieInstanceSetLayoutScatter {
  /** Uniform seeded disk scatter. */
  kind: "scatter";

  /**
   * Positive disk radius in meters.
   *
   * @exclusiveMinimum 0
   */
  radius: number;

  /**
   * Optional world Y law for a terrain disk. Scatter reads this law at the
   * resolved XZ, then adds the anchor Y as an offset. Omission preserves the
   * level disk at the anchor height. World authors admit the complete disk
   * against holes and exclusions before supplying this rule.
   */
  ground?: IAutoMovieHeightRule;
}
