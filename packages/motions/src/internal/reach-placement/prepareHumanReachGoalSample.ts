import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { HumanReachTrajectoryRead } from "./HumanReachTrajectoryRead";
import type { IHumanReachSample } from "./IHumanReachSample";
import { observeHumanReach } from "./observeHumanReach";

/** Resolve the target and bend on the same carried posture before fitting. */
export function prepareHumanReachGoalSample<Hint>(
  frame: IHumanReachSample<IAutoMovieRigidTransform>,
  hint: IHumanReachSample<Hint>,
  goal: (
    posture: IAutoMovieMotionHumanPosture,
    time: number,
    frame: IAutoMovieRigidTransform,
    hint: Hint,
  ) => IAutoMovieHumanLimbGoal,
): HumanReachTrajectoryRead {
  function read(posture: IAutoMovieMotionHumanPosture, time: number): IAutoMovieHumanLimbGoal {
    return goal(posture, time, frame(posture, time), hint(posture, time));
  }
  function observe(
    posture: IAutoMovieMotionHumanPosture,
    time: number,
  ): IAutoMovieResult<IAutoMovieHumanLimbGoal, IAutoMovieMotionError, null> {
    const at: ReturnType<typeof observeHumanReach<IAutoMovieRigidTransform>> = observeHumanReach(frame, posture, time);
    if (!at.success) return at;
    const pole: ReturnType<typeof observeHumanReach<Hint>> = observeHumanReach(hint, posture, time);
    if (!pole.success) return withContactWarnings(pole, at);
    return withContactWarnings({ ...pole, value: goal(posture, time, at.value, pole.value) }, at);
  }
  return Object.assign(read, { observe });
}
