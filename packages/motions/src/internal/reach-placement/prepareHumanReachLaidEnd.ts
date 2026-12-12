import type {
  IAutoMovieHumanLimbGoal,
  IAutoMovieRigidTransform,
  IAutoMovieMotionError,
  IAutoMovieResult,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEffector,
  IAutoMovieVector3,
} from "@automovie/interface";

import { observeHumanReach } from "./observeHumanReach";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { ORIGIN } from "../reference-frames/ORIGIN";
import type { IHumanReachMeasuring as IMeasuring } from "./IHumanReachMeasuring";
import { prepareHumanReachTrajectoryArmResult } from "./prepareHumanReachTrajectoryArmResult";
import { prepareHumanReachTrajectoryLeg } from "./prepareHumanReachTrajectoryLeg";

import { readHumanReachDistalShare as distalShare } from "./readHumanReachDistalShare";

/**
 * Prepare the wrist or ankle position in the target's coordinates. A rigid
 * target frame carries the same local point through every lean and every
 * second. Use the reach's own surface alignment on the identity frame so the
 * hand, held line or foot keeps its actual offset. A middle joint has none.
 */
export function prepareHumanReachLaidEnd(
  context: IAutoMovieMotionHumanActionContext,
  props: IMeasuring,
  held?: IAutoMovieRigidTransform,
): IAutoMovieResult<IAutoMovieVector3, IAutoMovieMotionError, null> | undefined {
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
  const read: ReturnType<typeof trajectory> = trajectory(context, {
    side: props.side,
    goal: { effector, target: { type: "world", transform: ORIGIN }, align },
    shape: "relaxed",
    opening: 0,
    contact: 0,
    back: 0,
    uses: [],
    variations: [],
  }, held);
  if (!read.success) return read;
  const goal: ReturnType<typeof observeHumanReach<IAutoMovieHumanLimbGoal>> =
    observeHumanReach(read.value, context.entry.posture, 0);
  return withContactWarnings(goal.success ? { ...goal, value: goal.value.point } : goal, read);
}
