import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanArmClearance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
} from "@automovie/interface";

import { prepareHumanArmAnglesAngles } from "../arm-placement/prepareHumanArmAnglesAngles";
import { prepareProjectHumanLimb } from "../arm-pose-planning/prepareProjectHumanLimb";
import { prepareIsHumanArmAlone } from "../arm-trajectory/kinematics/prepareIsHumanArmAlone";
import { prepareResolveHumanPosture } from "../body-kinematics/prepareResolveHumanPosture";
import { prepareHumanArmObservationLimbs } from "./prepareHumanArmObservationLimbs";
import { prepareHumanArmObservationReachingPose } from "./prepareHumanArmObservationReachingPose";

/**
 * reaching from an arm at rest to the arm a posture's solve fits for a
 * goal, with the posture's pose without that arm resolved once for both: the
 * base the arcs are measured on and, where the arm is the last limb the solve
 * fits and fits alone (`prepareIsHumanArmAlone`), the pose the goal's arm is fitted
 * on.
 * Parameter body: The body.
 * Parameter side: The arm.
 * Parameter maximumSpeed: Optional elbow and wrist travel limit in metres per
 * second during transport.
 * Returns: The reader of seconds, at the posture the arm moves in, whose own goal
 * for this arm is not read, the arm at the start and the arm's goal at the end,
 * world or attached.
 */
export function prepareHumanArmObservationReachingGoal(
  body: IAutoMovieMotionHumanBody,
  side: AutoMovieHumanSide,
  maximumSpeed?: number,
): (
  posture: IAutoMovieMotionHumanPosture,
  from: IAutoMovieMotionHumanArmClearance.IArm,
  goal: IAutoMovieHumanLimbGoal,
) => number {
  const left: boolean = side === "left";
  const limb: "leftArm" | "rightArm" = left ? "leftArm" : "rightArm";
  const without: ReturnType<typeof prepareHumanArmObservationLimbs> =
    prepareHumanArmObservationLimbs(side);
  const alone: ReturnType<typeof prepareIsHumanArmAlone> =
    prepareIsHumanArmAlone(side);
  const placed: readonly AutoMovieHumanSide[] = ["left", "right"];
  const angles: ReturnType<typeof prepareHumanArmAnglesAngles> =
    prepareHumanArmAnglesAngles(side);
  const reaching: ReturnType<typeof prepareHumanArmObservationReachingPose> =
    prepareHumanArmObservationReachingPose(body, side, maximumSpeed);
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  const fit: ReturnType<typeof prepareProjectHumanLimb> = prepareProjectHumanLimb(
    body,
    limb,
  );
  return (
    posture: IAutoMovieMotionHumanPosture,
    from: IAutoMovieMotionHumanArmClearance.IArm,
    goal: IAutoMovieHumanLimbGoal,
  ): number => {
    const base: IAutoMoviePose = resolve({
      ...posture,
      limbs: without(posture.limbs),
    }).pose;
    const fitted: IAutoMoviePose = alone(posture.limbs)
      ? fit(base, goal, placed).pose
      : resolve({
          ...posture,
          limbs: left
            ? { ...posture.limbs, leftArm: goal }
            : { ...posture.limbs, rightArm: goal },
        }).pose;
    return reaching(base, from, angles(fitted));
  };
}
