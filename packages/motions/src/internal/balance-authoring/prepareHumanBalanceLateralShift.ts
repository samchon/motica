import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanTrunk,
  IAutoMovieResult,
} from "@automovie/interface";

import { placeHumanRoot } from "../body-placement/placeHumanRoot";
import { prepareAuthoredHumanBalanceMeasure } from "./prepareAuthoredHumanBalanceMeasure";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { readHumanValidation } from "../human-refusal-diagnostics/readHumanValidation";
import { refuseHumanMotion } from "../human-refusal-diagnostics/refuseHumanMotion";

/**
 * Prepare a lateral weight shift over the standing entry's feet.
 *
 * @returns The shift or findings for its entry, travel or support.
 */
export function prepareHumanBalanceLateralShift(
  context: IAutoMovieMotionHumanActionContext,
  by: number,
): IAutoMovieResult<Required<Pick<IAutoMovieMotionHumanTrunk.ILean, "toward" | "shift">>, IAutoMovieMotionError, null> {
  const shift: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("by", Math.abs(by), {
    kind: "range", minimum: 0, maximum: null, unit: "m", open: "minimum",
  });
  if (!shift.success) return shift;
  if (context.entry.base.kind !== "standing")
    return refuseHumanMotion({
      kind: "base",
      axis: "base",
      value: context.entry.base.kind,
      feasible: { kind: "alternatives", values: ["standing on both feet"] },
      reason: "a planted weight shift requires both feet planted on the ground",
      fix: "establish a standing pose on both feet before shifting",
    }, context.offset);
  const margin: ReturnType<typeof readHumanValidation<number>> = readHumanValidation(context, (): number =>
    prepareAuthoredHumanBalanceMeasure(context)({
      posture: placeHumanRoot(context.entry.posture, {
        point: { x: by, y: 0, z: 0 },
        yaw: 0,
      }),
    }).margin);
  if (!margin.success) return margin;
  const inside: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("by", margin.value, {
    kind: "range", minimum: 0, maximum: null, unit: "m",
  });
  if (!inside.success) return inside;
  return { success: true, value: {
    toward: { type: "heading", azimuth: by > 0 ? 90 : -90 },
    shift: shift.value,
  } };
}
