import type {
  AutoMovieHumanSide,
  IAutoMovieHumanLimbGoal,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanSupportCarry,
  IAutoMovieMotionHumanWalkParams,
  IAutoMovieVector3,
} from "@automovie/interface";

import { planWalkResult } from "../../gait-admission/planWalkResult";
import { stance as operateLongInsertStepStance } from "./operate-long-insert-step/stance";
import { standing as operateLongInsertStepStanding } from "./operate-long-insert-step/standing";

/**
 * One step of a long insertion's stance along the bore's line: the walk law's
 * own plan from the stance it leaves to the one it reaches, the body keeping
 * its heading (`IAutoMovieMotionHumanWalkParams.facing`) and its arms to the
 * insertion. The entry is the act's own, carried to the stance left as
 * `HumanSupportStep` carries a walk onto its support's frame: its posture, pose
 * root and feet moved along the line, at rest; after an earlier step it stands
 * on the legs that step's walk ended on (`standing`), since a walk ends on its
 * own gait's stance, not on the entry's.
 * Parameter context: The operation's context.
 * Parameter toward: The unit horizontal line the stance moves along.
 * Parameter from: The stance left, metres along the line from the entry's.
 * Parameter to: The stance reached, metres along the line from the entry's.
 * Parameter ended: The posture the previous step's walk ended on; none for the
 * first step.
 * Returns: The walk's plan, from its own second 0.
 */
export function operateLongInsertStep(
  context: IAutoMovieMotionHumanActionContext<object>,
  toward: IAutoMovieVector3,
  from: number,
  to: number,
  ended?: IAutoMovieMotionHumanPosture,
): ReturnType<typeof planWalkResult> {
  const carry: IAutoMovieMotionHumanSupportCarry.ICarry =
    operateLongInsertStepStance(toward, from);
  const entry: IAutoMovieMotionHumanEntryState = context.entry;
  // Each foot where the previous walk put it down, else the entry's carried.
  function foot(
    side: AutoMovieHumanSide,
  ): IAutoMovieMotionHumanEntryState.IFoot {
    const leg: IAutoMovieHumanLimbGoal | undefined =
      side === "left" ? ended?.limbs.leftLeg : ended?.limbs.rightLeg;
    return {
      ...entry.feet[side],
      ankle: leg?.point ?? carry.point(entry.feet[side].ankle),
      rotation: leg?.rotation ?? entry.feet[side].rotation,
    };
  }
  const moved: IAutoMovieMotionHumanEntryState = {
    ...entry,
    velocity: { ...entry.velocity, linear: { x: 0, y: 0, z: 0 } },
    posture: operateLongInsertStepStanding(entry.posture, toward, from, ended),
    pose:
      entry.pose.root === undefined || entry.pose.root === null
        ? entry.pose
        : {
            ...entry.pose,
            root: {
              ...entry.pose.root,
              translation: carry.point(entry.pose.root.translation),
            },
          },
    feet: { left: foot("left"), right: foot("right") },
  };
  const root: IAutoMovieVector3 = operateLongInsertStepStance(toward, to)
    .point(entry.posture.root);
  const floor: number =
    Math.min(moved.feet.left.ankle.y, moved.feet.right.ankle.y) -
    context.body.measure.ankleHeight;
  const params: IAutoMovieMotionHumanWalkParams = {
    to: { x: root.x, y: floor, z: root.z },
    face: entry.posture.yaw,
    facing: { type: "yaw", yaw: entry.posture.yaw },
    armSwing: 0,
  };
  return planWalkResult({ ...context, params, entry: moved });
}
