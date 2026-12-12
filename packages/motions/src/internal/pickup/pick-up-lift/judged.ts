import {
  AutoMovieEngineBoneIndex,
  AutoMovieEngineFilmTolerance,
} from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieHumanoidBone,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBody,
  IAutoMovieResult,
} from "@automovie/interface";

import type { IHumanPoseBones } from "../../body-kinematics/IHumanPoseBones";
import { preparePoseBones } from "../../body-kinematics/preparePoseBones";
import { prepareResolveHumanPosture } from "../../body-kinematics/prepareResolveHumanPosture";
import type { IJudgedContext } from "./IJudgedContext";
import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Refuse a lift the plan's hand falls short of.
 *
 * The plan is solved at the grip's close and at `lifted`, and the hand's rise
 * between them is read against the lift: a hand the body cannot raise as far
 * as asked is refused, never lifted less in silence. Only the height counts;
 * position and attitude remain one complete limb goal throughout the lift,
 * with every other limb and digit goal preserved. The hand counts as risen
 * where it falls short by no more than the skin's give
 * (`AutoMovieEngineFilmTolerance.SELF`, 10 mm): a lift that much short
 * shows nothing the camera reads as a lift not made.
 * Parameter context: The pick up's context.
 * Parameter side: The lifting arm.
 * Parameter lift: The asked lift, metres.
 * Parameter plan: The pick up's plan.
 * Parameter closed: When the grip closes, seconds into the plan.
 * Parameter lifted: When the lift ends, seconds into the plan.
 * When the hand rises short of the lift by more than
 * the solver's tolerance.
 */
export function judged(
  context: IAutoMovieMotionHumanActionContext<IJudgedContext>,
  side: AutoMovieHumanSide,
  lift: number,
  plan: IAutoMovieMotionHumanActionPlan,
  closed: number,
  lifted: number,
): IAutoMovieResult<undefined, IAutoMovieMotionError, null> {
  if (lift <= 0) return { success: true, value: undefined };
  const body: IAutoMovieMotionHumanBody = context.body;
  const requested: readonly AutoMovieHumanoidBone[] = [`${side}Hand`];
  const readHand: IHumanPoseBones = preparePoseBones(body, requested);
  const hand: number = AutoMovieEngineBoneIndex[`${side}Hand`];
  const resolve: ReturnType<typeof prepareResolveHumanPosture> =
    prepareResolveHumanPosture(body);
  function wrist(t: number): number {
    return readHand(resolve(plan.posture(t, undefined)).pose)[hand]!
      .worldPosition.y;
  }
  const short: number = 1000 * (lift - (wrist(lifted) - wrist(closed)));
  const allowed: number = 1000 * AutoMovieEngineFilmTolerance.SELF;
  if (short > allowed)
    return refuseHumanMotion({
      kind: "reach",
      axis: "lift",
      value: short,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: allowed,
        unit: "mm",
      },
      reason: `${context.params.prop} taken by ${context.params.handle} cannot be lifted ${lift.toFixed(3)} m: the ${side} hand rises ${short.toFixed(1)} mm short of it, with the trunk and the legs taking what the arm cannot`,
      fix: "lift it less (`lift`), take it with the other hand, or stand where the arm can raise it",
    }, context.offset + lifted);
  return { success: true, value: undefined };
}
