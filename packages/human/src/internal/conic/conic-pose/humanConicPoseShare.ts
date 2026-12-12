import { AutoMovieEngineViewJointedPath } from "@automovie/engine";
import { humanResultReason } from "../../result/humanResultReason";

/**
 * A turn's set-back as a share of its half arclength, by its angle: the engine's own preparation of a made corner of that angle with a
 * half of 1 mm between two segments of 1 km (the set-back is linear in the half and does not read the lengths). A straight joint has
 * no turn; its share is the limit 1 of a vanishing angle, where the turn lies along both segments.
 */
export function humanConicPoseShare(angle: number): number {
  if (angle === 0) return 1;
  const madeResult = AutoMovieEngineViewJointedPath.prepare(
    [
      [-1e6, 0, 0],
      [0, 0, 0],
      [1e6 * Math.cos(angle), 1e6 * Math.sin(angle), 0],
    ],
    [1],
  );
  if (!madeResult.success)
    throw new Error("pose: no turn of " + angle + " rad: " + humanResultReason(madeResult));
  const made = madeResult.value;
  return made.turns[0]!.setback;
}
