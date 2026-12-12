import type { AutoMovieArkitChannel } from "./AutoMovieArkitChannel";

/**
 * One ARKit blendshape channel set to a weight.
 *
 * The weight is a coefficient, not a mesh target or proof of visible
 * deformation. `applyExpression` replaces the expanded preset weight for the
 * same channel; unmatched morph names have no effect.
 */
export interface IAutoMovieBlendshapeChannel {
  /** ARKit channel, from the closed 52-name menu. */
  channel: AutoMovieArkitChannel;

  /**
   * Activation weight in `[0, 1]`: `0` inactive, `1` full.
   *
   * @minimum 0
   * @maximum 1
   */
  weight: number;
}
