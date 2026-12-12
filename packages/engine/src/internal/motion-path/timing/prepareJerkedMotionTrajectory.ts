import type {
  IAutoMovieMotionTrajectory,
  IAutoMovieResult,
  IAutoMovieSpeedProfile,
} from "@automovie/interface";

import type { IMotionTrajectoryPathLeg } from "../geometry/IMotionTrajectoryPathLeg";
import type { ISmoothedMotionTrajectory } from "./ISmoothedMotionTrajectory";
import { prepareSmoothMotionTrajectoryJerk } from "./prepareSmoothMotionTrajectoryJerk";
import { readMotionTrajectoryJerkWindow } from "./readMotionTrajectoryJerkWindow";
import { readMotionTrajectoryError } from "./readMotionTrajectoryError";

/**
 * Average an admitted rest-to-rest profile. Every pause must outlast the
 * window so the entity can come to rest before it sets off again.
 */
export function prepareJerkedMotionTrajectory(
  jerk: number,
  profile: IAutoMovieSpeedProfile.IProfile,
  legs: readonly IMotionTrajectoryPathLeg[],
): IAutoMovieResult<ISmoothedMotionTrajectory, IAutoMovieMotionTrajectory.IError, null> {
  const window: number = readMotionTrajectoryJerkWindow(profile, jerk);
  const errors: IAutoMovieMotionTrajectory.IError[] = [];
  legs.forEach((row: IMotionTrajectoryPathLeg, index: number): void => {
    const pause: number | undefined = row.leg.pause;
    if (pause !== undefined && pause < window)
      errors.push(readMotionTrajectoryError(
        `trajectory.legs[${index}].pause`,
        pause,
        `a ${pause} s pause is shorter than the jerk cap's ${window} s ramp`,
        "Pause at least as long as the jerk cap's ramp.",
        { kind: "range", minimum: window, maximum: null, unit: "s" },
        "temporal",
      ));
  });
  if (errors.length !== 0) return { success: false, value: null, errors };
  return { success: true, value: prepareSmoothMotionTrajectoryJerk(profile, window) };
}
