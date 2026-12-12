import { AutoMovieEngineVector3 } from "@automovie/engine";
import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieVector3 } from "@automovie/interface";

import type { IKneelPlacementInput } from "./IKneelPlacementInput";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Where the kneeling hip joint comes to rest over the knee: behind the front
 * ankle by what the thigh's length leaves after the height difference, the
 * reverse lunge, or straight over a named floor point the knee comes down on,
 * the kneeling leg stepping there while the front foot stays planted.
 * Parameter input: The hip, the front foot and the optional knee point.
 * Returns: The kneeling hip joint, world metres.
 * When the hip over the named point would stand less
 * than the reverse lunge's distance behind the front ankle, folding the front
 * knee ahead of its foot, or the front foot would be out of the front leg's
 * reach.
 */
export function kneelPlace(
  input: IKneelPlacementInput,
  filmTime?: number,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const {
    body,
    hip,
    front,
    forward,
    behind,
    height,
    across,
    at,
  }: IKneelPlacementInput = input;
  if (at === undefined)
    return {
      success: true,
      value: {
      ...AutoMovieEngineVector3.add(
        hip,
        AutoMovieEngineVector3.scale(
          forward,
          AutoMovieEngineVector3.dot(
            AutoMovieEngineVector3.subtract(front, hip),
            forward,
          ) - behind,
        ),
      ),
        y: height,
      },
    };
  const placed: IAutoMovieVector3 = { x: at.x, y: height, z: at.z };
  const leg: number = body.measure.thigh + body.measure.shank;
  const along: number = AutoMovieEngineVector3.dot(
    AutoMovieEngineVector3.subtract(front, placed),
    forward,
  );
  if (along < behind)
    return refuseHumanMotion({
      kind: "reach",
      axis: "at",
      value: along,
      feasible: { kind: "range", minimum: behind, maximum: leg, unit: "m" },
      reason: `kneeling there leaves the hip ${along.toFixed(3)} m behind the front ankle, short of the reverse lunge's ${behind.toFixed(3)} m, so the front knee folds ahead of its foot by up to a thigh into whatever stands in front`,
      fix: "name a knee point at least the reverse lunge's distance behind the other foot, or leave at out",
    }, filmTime, at);
  const reach: number = AutoMovieEngineVector3.distance(
    AutoMovieEngineVector3.add(placed, across),
    front,
  );
  if (reach > leg)
    return refuseHumanMotion({
      kind: "reach",
      axis: "at",
      value: reach,
      feasible: { kind: "range", minimum: 0, maximum: leg, unit: "m" },
      reason: `kneeling there leaves the other ankle ${reach.toFixed(3)} m from its hip, beyond the leg's ${leg.toFixed(3)} m`,
      fix: "name a knee point within a leg's length of the other foot",
    }, filmTime, at);
  return { success: true, value: placed };
}
