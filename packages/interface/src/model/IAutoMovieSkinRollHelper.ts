import type { IAutoMovieTransform } from "../geometry/IAutoMovieTransform";
import type { AutoMovieHumanoidBone } from "../skeleton/AutoMovieHumanoidBone";
import type { AutoMovieSkinHelperBone } from "../skeleton/AutoMovieSkinHelperBone";

/**
 * One VRM 1.0 `VRMC_node_constraint`-style roll-constrained helper joint on a
 * mesh skin.
 *
 * The helper rides `parent` at `rest` and applies `weight` of `source`'s
 * extracted twist around `rollAxis` (Dobrowolski swing-twist decomposition).
 * Positive weights follow the source's roll (sibling convention); negative
 * weights counter-rotate a child helper so the proximal limb follows full
 * swing while absorbing `1 + weight` of twist.
 */
export interface IAutoMovieSkinRollHelper {
  /** Helper joint identifier, unique within the skin's helper list. */
  name: AutoMovieSkinHelperBone;

  /** Humanoid bone this helper is parented to in the rig hierarchy. */
  parent: AutoMovieHumanoidBone;

  /** Humanoid bone whose local twist around `rollAxis` drives this helper. */
  source: AutoMovieHumanoidBone;

  /** Rest-pose local transform relative to `parent`, metres. */
  rest: IAutoMovieTransform;

  /** Local axis in the source's rest frame whose roll component is extracted. */
  rollAxis: "x" | "y" | "z";

  /**
   * Fraction of `source`'s roll applied on top of `rest.rotation`, finite in
   * `[-1, 1]`.
   *
   * @minimum -1
   * @maximum 1
   */
  weight: number;
}
