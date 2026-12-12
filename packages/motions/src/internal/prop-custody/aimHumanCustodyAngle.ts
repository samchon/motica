import { AutoMovieEngineGravity } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionPropLaunchAimAngle,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { humanCustodyAngled } from "./humanCustodyAngled";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Resolve an elevation at authoring and again from the displayed release. */
export function aimHumanCustodyAngle(
  origin: IAutoMovieVector3,
  aim: IAutoMovieMotionPropLaunchAimAngle,
  filmTime?: number,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const { point, elevation, scattered }: IAutoMovieMotionPropLaunchAimAngle = aim;
  const gravity: number = AutoMovieEngineGravity.STANDARD;
  const nominal: IAutoMovieVector3 | undefined =
    humanCustodyAngled(origin, point, elevation, gravity);
  if (nominal === undefined)
    return refuseHumanMotion({
      kind: "reach",
      axis: "aim.elevation",
      value: elevation,
      feasible: {
        kind: "range",
        minimum:
          (Math.atan2(
            point.y - origin.y,
            Math.hypot(point.x - origin.x, point.z - origin.z),
          ) * 180) / Math.PI,
        maximum: 90,
        unit: "degrees",
        open: "both",
      },
      reason: `no release speed at ${elevation} degrees reaches the target`,
      fix: "release above the line from the release point to the target",
    }, filmTime, origin);
  // Nominal feasibility is independent of the draw.
  const value: IAutoMovieVector3 = scattered === undefined
    ? nominal
    : (humanCustodyAngled(origin, scattered, elevation, gravity) ?? nominal);
  return { success: true, value };
}
