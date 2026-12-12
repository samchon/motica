import {
  AutoMovieEngineRomTolerance,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionClock,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanBalance,
  IAutoMovieMotionHumanBody,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanPrimitive,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { HUMAN_ARM_TRAJECTORY_STEP } from "../../arm-trajectory/HUMAN_ARM_TRAJECTORY_STEP";
import { HUMAN_BALANCE_TOLERANCE } from "../../balance-authoring/HUMAN_BALANCE_TOLERANCE";
import { prepareHumanBalanceSupport } from "../../balance-reading/prepareHumanBalanceSupport";
import { prepareHumanTrunkBalance } from "../../body-kinematics/prepareHumanTrunkBalance";
import type { Balance } from "../../body-kinematics/prepare-human-trunk-balance/Balance";
import { humanFrameForward } from "../../floor-support/crawl/humanFrameForward";
import type { SupportOffset as HumanPhysicsSupportOffset } from "../../law/human-physics/SupportOffset";
import { prepareSupportOffset } from "../../law/human-physics/prepareSupportOffset";
import { prepareWeightAt } from "../../law/human-physics/prepareWeightAt";
import { prepareHumanPostureCorrection } from "../../walking-terrain/posture-correction/prepareHumanPostureCorrection";

/**
 * An operated mechanism's balance correction, written with the reach's lean: a
 * hip correction moves the root along the facing onto the feet's support
 * (`HumanPhysics.prepareSupportOffset`), a trunk correction tilts the lumbar spine
 * over it (`prepareHumanTrunkBalance`). Either is solved at its knots, the
 * clock's instants within the window among them, on the posture it corrects
 * (the base under the lean) and read from their trajectory
 * (`prepareHumanPostureCorrection`), so a read resolves no posture.
 * Parameter body: The body.
 * Parameter window: The balance window.
 * Parameter base: The plan's base.
 * Parameter clock: The operation's clock.
 * Parameter duration: The plan's seconds.
 * Parameter reachLean: The reach's lean, when the body stands on the floor.
 * Returns: The correction's primitive.
 */
export function operateCorrection(
  body: IAutoMovieMotionHumanBody,
  window: NonNullable<IAutoMovieMotionHumanBalance.Window>,
  base: IAutoMovieMotionHumanActionPlan,
  clock: IAutoMovieMotionClock,
  duration: number,
  reachLean: IAutoMovieMotionHumanPrimitive | undefined,
): IAutoMovieResult<IAutoMovieMotionHumanPrimitive, IAutoMovieMotionError, null> {
  const prepared: ReturnType<typeof prepareHumanTrunkBalance> | undefined =
    window.by === "trunk" ? prepareHumanTrunkBalance(body) : undefined;
  if (prepared?.success === false) return prepared;
  const trunk: Balance | undefined = prepared?.value;
  const support: ReturnType<typeof prepareHumanBalanceSupport> | undefined =
    window.by === "trunk" ? undefined : prepareHumanBalanceSupport(body);
  const weightAt: ReturnType<typeof prepareWeightAt> =
    prepareWeightAt(window);
  const supportOffset: ReturnType<typeof prepareSupportOffset> =
    prepareSupportOffset();
  function exact(
    posture: IAutoMovieMotionHumanPosture,
    t: number,
  ): IAutoMovieMotionHumanPosture {
    const weight: number = weightAt(t);
    if (weight === 0) return posture;
    if (trunk !== undefined) return trunk(posture, weight);
    const direction: IAutoMovieVector3 = humanFrameForward(posture.yaw);
    const shift: HumanPhysicsSupportOffset = supportOffset(
      support!(posture),
      direction,
    );
    return shift === null || shift === 0
      ? posture
      : {
          ...posture,
          root: AutoMovieEngineVector3.addScaled(
            posture.root,
            direction,
            shift * weight,
          ),
        };
  }
  const trajectory: ReturnType<typeof prepareHumanPostureCorrection> =
    prepareHumanPostureCorrection(
      (t: number): IAutoMovieMotionHumanPosture => {
        const below: IAutoMovieMotionHumanPosture = base.posture(t);
        return reachLean?.write(below, t) ?? below;
      },
      window,
      clock.instants.map(
        (instant: IAutoMovieMotionClock["instants"][number]): number =>
          instant.time,
      ),
      exact,
      {
        root: HUMAN_BALANCE_TOLERANCE,
        angle: AutoMovieEngineRomTolerance,
        step: HUMAN_ARM_TRAJECTORY_STEP,
      },
    );
  const value: IAutoMovieMotionHumanPrimitive = {
    ...reachLean,
    channels: reachLean?.channels ?? [window.by === "trunk" ? "trunk" : "root"],
    start: reachLean?.start ?? Math.max(0, window.start),
    end: reachLean?.end ?? Math.min(duration, window.end),
    write: (
      posture: IAutoMovieMotionHumanPosture,
      t: number,
      before?: IAutoMovieMotionHumanPrimitive.Reader,
      projection?: IAutoMovieMotionHumanPosture.Projection,
    ): IAutoMovieMotionHumanPosture =>
      trajectory(
        reachLean?.write(posture, t, before, projection) ?? posture,
        t,
      ),
  };
  return { ...prepared, success: true, value };
}
