import type { IAutoMovieMotionError, IAutoMovieResult, IAutoMovieRigidTransform } from "@automovie/interface";

import { putDownTargetRigid } from "./putDownTargetRigid";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/** Read the placed frame without normalizing an author's invalid rotation. */
export function admitPutDownRigidFrame(
  name: string,
  frame: IAutoMovieRigidTransform,
  filmTime: number,
): IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null> {
  return putDownTargetRigid(frame)
    ? { success: true, value: frame }
    : refuseHumanMotion({
        kind: "parameter",
        axis: "onto",
        value: name,
        reason: `${name} has a non-rigid frame at ${filmTime} s`,
        fix: "give the prop or socket a position and a unit rotation",
      }, filmTime);
}
