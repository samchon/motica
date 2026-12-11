import type {
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionFrameTarget,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffector,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";


import type { IHumanReachMeasuring as IMeasuring } from "./IHumanReachMeasuring";
import { prepareHumanReachTrajectoryArmResult } from "./prepareHumanReachTrajectoryArmResult";
import { prepareHumanReachTrajectoryLeg } from "./prepareHumanReachTrajectoryLeg";

import { readHumanReachDistalShare as distalShare } from "./readHumanReachDistalShare";

/**
 * Where an aligned goal on a target lays the limb's end joint, by the target
 * and then the posture and second: the wrist or the ankle behind the
 * effector's surface on the target, the end segment turned as the target's
 * frame turns it, read as the reach's own goal reads it
 * (`prepareHumanReachTrajectoryArmResult`, `prepareHumanReachTrajectoryLeg`) with
 * the target live at the second and no reaction delay. None with no alignment,
 * or for a middle-joint effector (an elbow, a forearm, a knee or a shin),
 * whose goal reads the target's position alone.
 */
export function prepareHumanReachLaidEnd(
  context: IAutoMovieMotionHumanActionContext,
  props: IMeasuring,
): ((target: IAutoMovieMotionFrameTarget) => IAutoMovieResult<
  (posture: IAutoMovieMotionHumanPosture, t: number) => IAutoMovieVector3,
  IAutoMovieMotionError,
  null
>) | undefined {
  type ILaid = IAutoMovieResult<
  (posture: IAutoMovieMotionHumanPosture, t: number) => IAutoMovieVector3,
  IAutoMovieMotionError,
  null
>;
  if (props.align === undefined || distalShare(props.effector) !== undefined)
    return undefined;
  const align: "contact" | "frame" = props.align;
  const arm: boolean = props.limb === "leftArm" || props.limb === "rightArm";
  const effector: IAutoMovieMotionHumanEffector =
    props.effector ??
    (arm
      ? { type: "hand", side: props.side }
      : { type: "foot", side: props.side });
  const trajectory: typeof prepareHumanReachTrajectoryArmResult = arm
    ? prepareHumanReachTrajectoryArmResult
    : prepareHumanReachTrajectoryLeg;
  return (target: IAutoMovieMotionFrameTarget): ILaid => {
    const read: ReturnType<typeof trajectory> = trajectory(context, {
      side: props.side,
      goal: { effector, target, align, track: "live", delay: 0 },
      shape: "relaxed",
      opening: 0,
      contact: 0,
      back: 0,
      uses: [],
      variations: [],
    });
    if (!read.success) return read;
    return { ...read, value: (posture: IAutoMovieMotionHumanPosture, t: number): IAutoMovieVector3 =>
      read.value(posture, t).point };
  };
}
