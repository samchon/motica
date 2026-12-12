import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineMath,
  AutoMovieEngineMotionSampling,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieVector3,
} from "@automovie/interface";

import { BEND_LOWER_REACH } from "../../arm-placement/BEND_LOWER_REACH";
import { prepareBendLowerSolve } from "../../bend-lowering/prepareBendLowerSolve";
import { prepareBendLowerStance } from "../../bend-lowering/prepareBendLowerStance";
import { HUMAN_ARM_TRAJECTORY_TOLERANCE } from "../../body-kinematics/HUMAN_ARM_TRAJECTORY_TOLERANCE";
import { prepareHumanTrunkResolve } from "../../trunk-pose/prepareHumanTrunkResolve";
import type { IStance as IPickUpPostureStance } from "../pick-up-posture/IStance";
import { ARM as PICK_UP_LIFT_ARM } from "./ARM";
import type { IRaise as IPickUpLiftRaise } from "./IRaise";
import { SCAN as PICK_UP_LIFT_SCAN } from "./SCAN";

/*
 * The body that carries a pick up's lift, and the judgement of the lift.
 *
 * A lift is a whole-body task: where the arm alone cannot bring the wrist to
 * its lifted place from the body the grip was taken from, the body carries the
 * rest, as whole-body reaching apportions a hand's movement among the arm, the
 * trunk and the legs (Sha and Thomas 2011, arXiv:1108.1940). The freedoms are
 * taken in order: the arm alone; then the trunk inclined toward the lifted
 * place within its sagittal range, as the bend law inclines it
 * (`bendLowerSolve`, the hips moved back to keep the body over its feet); then
 * a lowered stance straightened part of the way, never past the landing of a
 * foot it stepped. Each closes on the arm near full extension
 * (`BEND_LOWER_REACH`) first and on the straight arm after. Where none of them
 * reaches, a standing body steps for the lift (`pickUpStance`); what is still
 * beyond is left to the arm, and the plan's own hand is judged: a lift it falls
 * short of is refused.
 */

/**
 * The body that brings the wrist to its lifted place.
 *
 * A standing body lowered for the grip lifts with its legs: the stance
 * straightens the least share that raises the shoulder by the lift, so the
 * arm keeps about the angles it gripped with. An arm lifting on its own
 * inside a lowered stance passes the thigh it folded beside, which the arm's
 * planned trajectory refuses. Otherwise, and where the legs do not rise far
 * enough, the arm alone, the trunk's inclination and the stance's least
 * straightening that reaches are tried in that order.
 * Parameter context: The pick up's context.
 * Parameter side: The lifting arm.
 * Parameter lifted: The wrist's lifted place, world metres.
 * Parameter lift: The asked lift, metres.
 * Parameter stance: The stance the grip was taken from, if the body moved for it.
 * Parameter held: The stance's bottom posture, the entry's when it did not.
 * Returns: The raise, `ARM` where the arm alone reaches; null where nothing
 * does, for the stance to step for the lift (`pickUpStance`).
 */
export function raise(
  context: IAutoMovieMotionHumanActionContext<object>,
  side: AutoMovieHumanSide,
  lifted: IAutoMovieVector3,
  lift: number,
  stance: IPickUpPostureStance | null,
  held: IAutoMovieMotionHumanPosture,
): IPickUpLiftRaise | null {
  const body: IAutoMovieMotionHumanBody = context.body;
  const arm: number = body.measure.upperArm + body.measure.forearm;
  const readShoulder: ReturnType<typeof prepareHumanTrunkResolve> =
    prepareHumanTrunkResolve(body, [`${side}UpperArm`]);
  const upperArm: number = AutoMovieEngineBoneIndex[`${side}UpperArm`];
  function shoulder(
    posture: IAutoMovieMotionHumanPosture,
  ): IAutoMovieVector3 {
    return readShoulder(posture)[upperArm]!.worldPosition;
  }
  function far(posture: IAutoMovieMotionHumanPosture): number {
    return AutoMovieEngineVector3.length(
      AutoMovieEngineVector3.subtract(lifted, shoulder(posture)),
    );
  }
  // A straightening's share is resolved until what is left of it moves the
  // shoulder less than the arm planner's millimetre
  // (`HUMAN_ARM_TRAJECTORY_TOLERANCE`): a finer share moves nothing the
  // camera or the arm's own fit reads. The shoulder's travel over the bracket
  // scales the bracket to that step.
  function shareStep(
    from: number,
    to: number,
    at: (ratio: number) => IAutoMovieMotionHumanPosture,
  ): number {
    const travel: number = AutoMovieEngineVector3.distance(
      shoulder(at(from)),
      shoulder(at(to)),
    );
    return (
      Math.abs(to - from) *
      Math.min(1, HUMAN_ARM_TRAJECTORY_TOLERANCE / 1000 / travel)
    );
  }
  // A foot that stepped stays where it landed: the stance straightens no
  // further than the share of the way at which it lands.
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const floor: number =
    stance?.step === undefined ? 0 : share(stance.step.on);
  const solveTrunk: ReturnType<typeof prepareBendLowerSolve> =
    prepareBendLowerSolve(body, side, "stoop");

  // A standing body lowered on its legs lifts with them: the least
  // straightening whose shoulder has risen by the lift. A seated body's
  // lean is no lift of the legs.
  if (stance !== null && context.entry.base.kind === "standing") {
    function height(posture: IAutoMovieMotionHumanPosture): number {
      return shoulder(posture).y;
    }
    const bottom: number = height(held);
    // Bound after narrowing: the hoisted `short` below reads it.
    const lowered: IPickUpPostureStance = stance;
    function short(ratio: number): boolean {
      return height(lowered.at(ratio)) - bottom < lift;
    }
    if (!short(floor))
      return {
        trunk: null,
        share: AutoMovieEngineMath.bracketedBisection(
          short,
          1,
          floor,
          shareStep(1, floor, (ratio: number) => lowered.at(ratio)),
        ),
      };
  }
  if (far(held) <= arm + 1e-6) return PICK_UP_LIFT_ARM;
  const complete: ReturnType<typeof prepareBendLowerStance> | undefined =
    held.limbs.leftLeg !== undefined && held.limbs.rightLeg !== undefined
      ? undefined
      : prepareBendLowerStance(body, context.entry);
  const upright: IAutoMovieMotionHumanPosture = complete?.(held) ?? held;
  for (const reach of [BEND_LOWER_REACH * arm, arm]) {
    // The trunk, inclined toward the lifted place.
    const solved: ReturnType<typeof solveTrunk> = solveTrunk(upright, lifted, reach);
    if (solved.success)
      return {
        trunk: {
          ...solved.value,
          ...(complete === undefined ? {} : { complete }),
        },
        share: 1,
      };

    // The stance, straightened the least share that reaches: scanned up
    // from the bottom, then bisected from the step before.
    if (stance === null) continue;
    let before: number = 1;
    let reached: number | null = null;
    for (let s: number = 1 - PICK_UP_LIFT_SCAN; s > floor - PICK_UP_LIFT_SCAN; s -= PICK_UP_LIFT_SCAN) {
      const ratio: number = Math.max(floor, s);
      if (far(stance.at(ratio)) <= reach) {
        reached = ratio;
        break;
      }
      before = ratio;
    }
    if (reached === null) continue;
    return {
      trunk: null,
      share: AutoMovieEngineMath.bracketedBisection(
        (ratio: number): boolean => far(stance.at(ratio)) > reach,
        before,
        reached,
        shareStep(before, reached, (ratio: number) => stance.at(ratio)),
      ),
    };
  }
  return null;
}
