import type { AutoMovieEnginePhysics } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieCurlChainUntilContact,
  IAutoMovieMotionHumanBody,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanGripChain } from "../grasp/prepareHumanGripChain";
import { HUMAN_DIGIT_NAMES } from "./HUMAN_DIGIT_NAMES";
import type { IHumanDigitColliderPlacement } from "./IHumanDigitColliderPlacement";
import { prepareReadHumanDigitNearBody } from "./prepareReadHumanDigitNearBody";
import { prepareReadHumanDigitPhalanges } from "./prepareReadHumanDigitPhalanges";

/**
 * What the digit fit reads of a hand on a posed body (`fitHumanDigits`): its
 * digits' names, the bones of its own hand, how deep its phalanges lie in the
 * body's colliders near it, its phalanges' points and a goal carried from a
 * bone's posed frame into the world.
 *
 * One hand's unchanged phalanx-depth reduction over a caller-owned body
 * placement.
 */
export function prepareReadHumanDigitDepth(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
): (
  bones: IAutoMovieResolvedBones,
  placed: readonly IHumanDigitColliderPlacement[],
  threshold?: number,
) => number {
  const nearBody = prepareReadHumanDigitNearBody(body, side);
  const grip = prepareHumanGripChain(body, side);
  // A chain's refusal is held until its digit's turn.
  const digits = HUMAN_DIGIT_NAMES.map((digit) => {
    try {
      const chain: IAutoMovieCurlChainUntilContact.IChain = grip(digit);
      return {
        radii: chain.radii,
        phalanges: prepareReadHumanDigitPhalanges(chain),
      };
    } catch (refused) {
      return {
        radii: [],
        phalanges: (): IAutoMovieVector3[] => {
          throw refused;
        },
      };
    }
  });
  return (
    bones: IAutoMovieResolvedBones,
    placed: readonly IHumanDigitColliderPlacement[],
    threshold: number = Infinity,
  ): number => {
    const near: AutoMovieEnginePhysics.SegmentDistance[] = nearBody(
      bones,
      placed,
    );
    let deepest: number = -Infinity;
    for (const { radii, phalanges } of digits) {
      const points: IAutoMovieVector3[] = phalanges(bones);
      for (const distance of near)
        for (let i: number = 1; i < points.length; i++) {
          deepest = Math.max(
            deepest,
            radii[i - 1]! - distance(points[i - 1]!, points[i]!),
          );
          if (deepest > threshold) return deepest;
        }
    }
    return deepest;
  };
}
