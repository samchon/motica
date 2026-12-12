import type { AutoMovieExpressionPreset } from "./AutoMovieExpressionPreset";
import type { IAutoMovieBlendshapeChannel } from "./IAutoMovieBlendshapeChannel";

/**
 * A facial expression at one instant: preset, intensity and nullable ARKit
 * overrides.
 *
 * `validateExpression` refuses unknown names, magnitudes outside `[0, 1]` and
 * repeated channels. The viewer clamps finite values to `[0, 1]` and treats
 * nonfinite values as zero. `SampleMotion` blends same-preset intensity and
 * channel weights by outgoing eased progress, switching presets at progress
 * 0.5; an absent side is neutral intensity zero. Cubic y controls may overshoot
 * between keys, and the sampler does not gate those magnitudes.
 */
export interface IAutoMovieExpression {
  /** Coarse emotion, viseme or eye intent. */
  preset: AutoMovieExpressionPreset;

  /**
   * How strongly `preset` applies, in `[0, 1]`.
   *
   * @minimum 0
   * @maximum 1
   */
  intensity: number;

  /**
   * ARKit weights replacing expanded preset contributions for the same channel,
   * or null when there are no overrides; each channel at most once.
   */
  blendshapes: IAutoMovieBlendshapeChannel[] | null;
}
