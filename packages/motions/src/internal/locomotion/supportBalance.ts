import { AutoMovieEngineRomTolerance } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanContactWindow,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { HUMAN_ARM_TRAJECTORY_STEP } from "../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import { HUMAN_BALANCE_TOLERANCE } from "../balance-authoring/HUMAN_BALANCE_TOLERANCE";
import { prepareSupportCorrection } from "../body-kinematics/prepareSupportCorrection";
import { prepareBearingTrunkBalance } from "../floor-support/bracing/prepareBearingTrunkBalance";
import type { IBalanced as IHumanPhysicsBalanced } from "../law/human-physics/IBalanced";
import { declared as humanPhysicsDeclared } from "../law/human-physics/declared";
import { readBalanceWindow } from "../law/human-physics/readBalanceWindow";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { prepareIntersects } from "../law/human-physics/prepareIntersects";
import { prepareHumanPostureCorrection } from "../walking-terrain/posture-correction/prepareHumanPostureCorrection";
import { supportBalanceUpper as upper } from "./supportBalanceUpper";

/**
 * Apply the authored clock of a support action or its composition after the
 * constraint keys fix their times.
 */
export function supportBalance<P extends IHumanPhysicsBalanced>(
  context: IAutoMovieMotionHumanActionContext<P>,
  plan: IAutoMovieMotionHumanActionPlan,
): IAutoMovieResult<IAutoMovieMotionHumanActionPlan, IAutoMovieMotionError> {
  const requested: ReturnType<typeof readBalanceWindow> = readBalanceWindow(
    context.params,
    {},
    context.offset,
    plan,
    context.time,
  );
  if (!requested.success) return { ...requested, value: plan };
  const window: IAutoMovieMotionHumanBalance.Window = requested.value;
  if (window === null)
    return { ...requested, value: { ...plan, ...humanPhysicsDeclared(context.params, null) } };
  // Lumbar rotation preserves lower-body contacts directly. A pinned arm or
  // pelvis instead requires the constrained fit on that sample's actual anchors.
  const intersects: ReturnType<typeof prepareIntersects> =
    prepareIntersects(window);
  const pinned: boolean = plan.contacts.some(
    (contact) =>
      upper(contact) &&
      intersects(
        plan.end * contact.start,
        plan.end * contact.end,
      ),
  );
  const trunk: ReturnType<typeof prepareBearingTrunkBalance> | undefined =
    window.by === "trunk" && !pinned
      ? prepareBearingTrunkBalance(
          context.body,
          window,
          plan.end,
          plan.contacts,
        )
      : undefined;
  if (trunk?.success === false) return withContactWarnings({ ...trunk, value: plan }, requested);
  const fit: ReturnType<typeof prepareSupportCorrection> | undefined =
    trunk === undefined ? prepareSupportCorrection(context.body, window, plan, context.offset) : undefined;
  const errors: IAutoMovieMotionError[] = [];
  const warnings: IAutoMovieMotionError[] = [];
  function adjust(posture: IAutoMovieMotionHumanPosture, t: number): IAutoMovieMotionHumanPosture {
    if (trunk?.success) return trunk.value(posture, t);
    // The trajectory sampler needs a posture for each knot. After refusal
    // discard the entire correction and keep the original supported motion.
    if (errors.length !== 0) return posture;
    const knot: ReturnType<NonNullable<typeof fit>> = fit!(posture, t);
    warnings.push(...(knot.warnings ?? []));
    if (!knot.success) errors.push(...knot.errors);
    return knot.value;
  }
  // The correction is solved at its knots on the plan's own posture and read
  // from their trajectory (`prepareHumanPostureCorrection`): the support changes
  // where a contact window opens or closes.
  const corrected: (
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ) => IAutoMovieMotionHumanPosture =
    prepareHumanPostureCorrection(
      (t: number): IAutoMovieMotionHumanPosture => plan.posture(t),
      window,
      plan.contacts.flatMap(
        (contact: IAutoMovieMotionHumanContactWindow): number[] => [
          contact.start * plan.end,
          contact.end * plan.end,
        ],
      ),
      adjust,
      {
        root: HUMAN_BALANCE_TOLERANCE,
        angle: AutoMovieEngineRomTolerance,
        step: HUMAN_ARM_TRAJECTORY_STEP,
      },
    );
  if (errors.length !== 0)
    return withContactWarnings({ success: false, value: plan, errors }, requested, trunk, { warnings });
  function correct(
    read: IAutoMovieMotionHumanActionPlan.Read,
  ): IAutoMovieMotionHumanActionPlan.Read {
    return (t, projection, evaluation) =>
      corrected(read(t, projection, evaluation), t);
  }
  const value: IAutoMovieMotionHumanActionPlan = {
    ...plan,
    ...humanPhysicsDeclared(context.params, window),
    posture: correct(plan.posture),
    ...(plan.preparePosture === undefined
      ? {}
      : { preparePosture: (channels) => correct(plan.preparePosture!(channels)) }),
  };
  return withContactWarnings({ success: true, value }, requested, trunk, { warnings });
}
