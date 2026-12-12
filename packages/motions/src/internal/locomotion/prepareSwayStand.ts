import type {
  AutoMovieHumanSide,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IHumanStandSettle } from "../foot-support/IHumanStandSettle";
import { prepareHumanFramePoint } from "../reference-frames/prepareHumanFramePoint";
import { createHumanMotionAbort } from "../human-refusal-diagnostics/humanMotionAbort";
import { createHumanRangeRefusal } from "../human-refusal-diagnostics/createHumanRangeRefusal";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { toHumanMotionError } from "../human-refusal-diagnostics/toHumanMotionError";
import type { IHumanMotionAbortProps } from "../human-refusal-diagnostics/IHumanMotionAbortProps";

/**
 * A sway's displacement from its two unit signals, signed side to side in the
 * acting side's frame, so a left action's sway mirrors a right one's.
 */
export function prepareSwayStand(
  context: IAutoMovieMotionHumanActionContext,
  stand: IHumanStandSettle,
  side: AutoMovieHumanSide,
): IAutoMovieResult<(across: number, along: number) => IAutoMovieVector3, IAutoMovieMotionError, null> {
  if (stand.sway < 0)
    return createHumanRangeRefusal("sway", stand.sway, {
      kind: "range", minimum: 0, maximum: null, unit: "m",
    }, (finding: IHumanMotionAbortProps): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> =>
      humanValidationFailure(context, [finding]));
  const place: ReturnType<typeof prepareHumanFramePoint> =
    prepareHumanFramePoint({
      origin: { x: 0, y: 0, z: 0 },
      yaw: stand.feet.yaw,
    });
  const amplitude: number = stand.sway * Math.SQRT2;
  // A representable RMS displacement must also have a representable peak.
  if (stand.sway <= Number.MAX_VALUE && amplitude > Number.MAX_VALUE)
    throw createHumanMotionAbort({
      structural: true,
      kind: "parameter",
      axis: "sway",
      value: stand.sway,
      reason: "the sway has no representable standing displacement",
      fix: "give a sway amplitude the stance can represent in metres",
    });
  const aside: number = side === "left" ? -amplitude : amplitude;
  const value: (across: number, along: number) => IAutoMovieVector3 =
    (across: number, along: number): IAutoMovieVector3 =>
      place({ x: aside * across, y: 0, z: amplitude * along });
  // Prieto et al. (1996) measured quiet stance sway in millimetres. This
  // provisional warning flags authored sway roughly an order above that band.
  const quietMaximum: number = 0.05;
  if (stand.sway <= quietMaximum) return { success: true, value };
  return {
    success: true,
    value,
    warnings: [toHumanMotionError({
      kind: "parameter",
      performer: context.subject,
      axis: "sway",
      value: stand.sway,
      feasible: { kind: "range", minimum: 0, maximum: quietMaximum, unit: "m" },
      reason: "the standing sway is large for quiet stance",
      fix: "use quiet-stance sway or author a deliberate weight shift",
    }, context.offset, undefined, "warning")],
  };
}
