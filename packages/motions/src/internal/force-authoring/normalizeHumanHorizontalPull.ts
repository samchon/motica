import type { IAutoMovieMotionError, IAutoMovieResult,  IAutoMovieVector3 } from "@automovie/interface";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";


/**
 * A pull's direction on the floor, unit; refused with no horizontal part.
 */
export function normalizeHumanHorizontalPull(direction: IAutoMovieVector3, filmTime?: number): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> {
  const length: number = Math.hypot(direction.x, direction.z);
  if (length <= 0)
    return refuseHumanMotion({
      kind: "parameter",
      axis: "direction",
      value: `${direction.x} ${direction.y} ${direction.z}`,
      reason: "a pull through grips draws its partner along the floor",
      fix: "give a direction with a horizontal part",
    }, filmTime);
  return { success: true, value: { x: direction.x / length, y: 0, z: direction.z / length } };
}
