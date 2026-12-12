import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieAngleRange,
  IAutoMovieEffector,
  IAutoMovieMotionChain,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { ILeggedSwingFoldBound } from "./ILeggedSwingFoldBound";

/**
 * A fold on a chain of four or five links at its next-to-last link with a
 * flexion axis; none otherwise. A clinical limit on the folded link bounds
 * the fold by its flexion range, which holds the rest's zero; any other
 * declared range leaves the fold unbounded and the rig admits its turns.
 */
export function bindLeggedSwingFold(
  chain: readonly IAutoMovieMotionChain.ILink[],
  fold: IAutoMovieEffector.ISwingFold,
): ILeggedSwingFoldBound | null {
  const index: number = chain.findIndex(
    (joint: IAutoMovieMotionChain.ILink): boolean => joint.link === fold.link,
  );
  const axis: IAutoMovieVector3 | undefined = chain[index]?.axes?.flexion;
  const length: number =
    axis === undefined ? 0 : AutoMovieEngineVector3.length(axis);
  if (
    (chain.length !== 4 && chain.length !== 5) ||
    index !== chain.length - 2 ||
    axis === undefined ||
    length === 0 ||
    (fold.direction !== 1 && fold.direction !== -1)
  )
    return null;
  const limit: IAutoMovieMotionChain.ILink["limit"] = chain[index]!.limit;
  const range: IAutoMovieAngleRange | null =
    limit.type === "clinical" ? limit.constraint.flexion : null;
  // An immobile flexion, or a range without the rest's zero, folds no way.
  if (
    limit.type === "clinical" &&
    (range === null || range.min > 0 || range.max < 0)
  )
    return null;
  return {
    index,
    axis: AutoMovieEngineVector3.scale(axis, 1 / length),
    direction: fold.direction,
    range,
  };
}
