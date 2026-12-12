import { AutoMovieEngineMotionSampling } from "@automovie/engine";
import type {
  AutoMovieHumanSide,
  AutoMovieMotionHumanChannel,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanActionPlan,
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanStand,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareHumanArmSwing } from "../arm-trajectory/swing/prepareHumanArmSwing";
import { prepareOf as humanSupportCarryPrepareOf } from "../carrier-support/human-support-carry/prepareOf";
import type { IHumanStandSettle } from "../foot-support/IHumanStandSettle";
import { preparePoseStand } from "../foot-support/preparePoseStand";
import { prepareStandClock } from "../foot-support/prepareStandClock";
import { prepareStandSurface } from "../foot-support/prepareStandSurface";
import { settleStand } from "../foot-support/settleStand";
import { SIDES } from "../reference-frames/SIDES";
import type { IPrepareStandReading as IStandReading } from "./IPrepareStandReading";
import { STAND_NO_SWAY as NO_SWAY } from "./STAND_NO_SWAY";
import { prepareStandCarry } from "./prepareStandCarry";
import { prepareStandDisplacement } from "./prepareStandDisplacement";

/** Standing geometry and the posture reader bound to its action clock. */
export function prepareStandReading(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStand.IParams>,
  side: AutoMovieHumanSide,
): (duration: number) => IAutoMovieResult<IStandReading, IAutoMovieMotionError, null> {
  const stood: ReturnType<typeof settleStand> = settleStand(context);
  if (!stood.success) return (): typeof stood => stood;
  const stand: IHumanStandSettle = stood.value;
  const surface: ReturnType<typeof prepareStandSurface> = prepareStandSurface(context, stand.on);
  if (!surface.success) return (): typeof surface => surface;
  const settleAt: ReturnType<typeof prepareStandClock> =
    prepareStandClock(context, stand);
  const pose: ReturnType<typeof preparePoseStand> = preparePoseStand(
    context.body,
    stand,
  );
  const prepared: ReturnType<typeof prepareStandDisplacement> | undefined =
    stand.sway === 0
      ? undefined
      : prepareStandDisplacement(context, stand, side);
  if (prepared?.success === false) return (): typeof prepared => prepared;
  const clear: ReturnType<typeof prepareHumanArmSwing> = prepareHumanArmSwing(
    context.body,
    SIDES,
  );
  const { share }: AutoMovieEngineMotionSampling.IMinimumJerk =
    AutoMovieEngineMotionSampling.prepareMinimumJerk();
  const carry: ReturnType<typeof humanSupportCarryPrepareOf> | undefined =
    prepareStandCarry(surface.value, context.offset);
  return (duration: number): IAutoMovieResult<IStandReading, IAutoMovieMotionError, null> => {
    const timed: ReturnType<typeof settleAt> = settleAt(duration);
    if (!timed.success) return timed;
    const settle: number = timed.value;
    const displacement: ((t: number) => IAutoMovieVector3) | undefined =
      prepared?.value(duration);
    function write(t: number): IAutoMovieMotionHumanPosture {
      const inside: number = Math.min(duration, Math.max(0, t));
      return pose(
        share(inside / settle),
        displacement?.(inside) ?? NO_SWAY,
        carry?.(context.offset + inside),
      );
    }
    function cleared(t: number): IAutoMovieMotionHumanPosture {
      const written: IAutoMovieMotionHumanPosture = write(t);
      return t >= settle ? written : clear(written);
    }
    const value: IStandReading = {
      stand,
      settle,
      posture: cleared,
      preparePosture: (
        channels: readonly AutoMovieMotionHumanChannel[],
      ): IAutoMovieMotionHumanActionPlan.Read =>
        channels.includes("leftArm") || channels.includes("rightArm")
          ? cleared
          : write,
    };
    const warnings: readonly IAutoMovieMotionError[] = [
      ...(stood.warnings ?? []), ...(prepared?.warnings ?? []), ...(timed.warnings ?? []),
    ];
    return warnings.length === 0 ? { success: true, value } : { success: true, value, warnings };
  };
}
