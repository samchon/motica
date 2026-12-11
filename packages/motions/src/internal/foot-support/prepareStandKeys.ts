import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
} from "@automovie/interface";

import { prepareHumanArmSwing } from "../arm-trajectory/swing/prepareHumanArmSwing";
import { STAND_NO_SWAY as NO_SWAY } from "../locomotion/STAND_NO_SWAY";
import { prepareStandCarry } from "../locomotion/prepareStandCarry";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { SIDES } from "../reference-frames/SIDES";
import type { IHumanStandSettle } from "./IHumanStandSettle";
import type { IStandKeys } from "./IStandKeys";
import { preparePoseStand } from "./preparePoseStand";
import { prepareStandClock } from "./prepareStandClock";
import { prepareStandSurface } from "./prepareStandSurface";
import { settleStand } from "./settleStand";

/**
 * Read just the standing keys a caller uses. Sway vanishes at both endpoints,
 * and the settled key follows the support to the end of the selected duration.
 */
export function prepareStandKeys(
  context: IAutoMovieMotionHumanActionContext,
  duration: number,
): IAutoMovieResult<IStandKeys, IAutoMovieMotionError, null> {
  const stood: ReturnType<typeof settleStand> = settleStand({
    ...context,
    params: { sway: 0 },
  });
  if (!stood.success) return stood;
  const stand: IHumanStandSettle = stood.value;
  const timed: ReturnType<ReturnType<typeof prepareStandClock>> = prepareStandClock(context, stand)(duration);
  if (!timed.success) return withContactWarnings(timed, stood);
  const surface: ReturnType<typeof prepareStandSurface> = prepareStandSurface(context, stand.on);
  if (!surface.success) return withContactWarnings(surface, stood, timed);
  const pose: ReturnType<typeof preparePoseStand> = preparePoseStand(
    context.body,
    stand,
  );
  let carry: ReturnType<typeof prepareStandCarry>;
  const warnings: readonly IAutoMovieMotionError[] = [...(stood.warnings ?? []), ...(timed.warnings ?? []), ...(surface.warnings ?? [])];
  return { success: true, ...(warnings.length === 0 ? {} : { warnings }), value: {
    supports: stand.supports,
    entry: (): IAutoMovieMotionHumanPosture =>
      prepareHumanArmSwing(context.body, SIDES)(pose(0, NO_SWAY)),
    settled: (): IAutoMovieMotionHumanPosture => {
      carry ??= prepareStandCarry(surface.value, context.offset);
      return pose(1, NO_SWAY, carry?.(context.offset + duration));
    },
  } };
}
