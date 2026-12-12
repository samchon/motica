import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanShiftStandingWeight,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBalance } from "../../authoring/AutoMovieMotionHumanBalance";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanTrunk } from "../../authoring/AutoMovieMotionHumanTrunk";
import { SHIFT_TRANSFER } from "./SHIFT_TRANSFER";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Shift the weight sideways with both feet planted: the hips travel `by`
 * metres toward the performer's left (negative, the right) with the trunk
 * upright, hold, and return when a return time is given.
 */
export function everydayShiftStandingWeight(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanShiftStandingWeight>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { by, duration, hold = 0, returnDuration: returnSeconds } = context.params;
  for (const [axis, value, unit] of [
    ["by", Math.abs(by), "m"],
    ["duration", duration, "s"],
    ["hold", hold, "s"],
    ["returnSeconds", returnSeconds, "s"],
  ] as const) {
    if (value === undefined) continue;
    const admitted: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(axis, value, {
      kind: "range", minimum: 0, maximum: null, unit,
      ...(axis === "hold" ? {} : { open: "minimum" as const }),
    });
    if (!admitted.success) return humanValidationFailure(context, admitted.errors);
  }
  const shift: ReturnType<typeof AutoMovieMotionHumanBalance.lateralShift> =
    AutoMovieMotionHumanBalance.lateralShift(context, by);
  if (!shift.success) return shift;
  const transfer: IAutoMovieMotionHumanPhases.Length = duration ?? {
    type: "range",
    range: SHIFT_TRANSFER,
  };
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"transfer" | "shifted" | "release", "returned">> =
    AutoMovieMotionHumanPhases.sequenceResult<"transfer" | "shifted" | "release", "returned">(context, {
    ...(returnSeconds === undefined ? {} : { names: { end: "returned" } }),
    phases: [
      { name: "transfer", length: transfer, fixed: true, event: false },
      { name: "shifted", length: hold, still: true },
      ...(returnSeconds === undefined
        ? []
        : [{ name: "release" as const, length: returnSeconds, fixed: true }]),
    ],
  });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    interrupts: {
      any: [
        {
          window: { start: "shifted", end: 1 },
          kind: "inertialize",
          entry: 0,
        },
      ],
    },
    // The planted legs carry the shift, leaving the arms, hands and head to
    // overlays.
    yields: [
      "head",
      "leftHand",
      "rightHand",
      "leftArm",
      "rightArm",
      "trunkTurn",
    ],
    phases,
    base: withContactWarnings(AutoMovieMotionHumanBase.stand(context, { phases }), clock),
    decisive: "shifted",
    parts: [
      AutoMovieMotionHumanTrunk.lean(context, {
        phases,
        start: "start",
        end: "end",
        rise: AutoMovieMotionHumanPhases.span(phases, "start", "shifted"),
        fall:
          returnSeconds === undefined
            ? 0
            : AutoMovieMotionHumanPhases.span(phases, "release", "end"),
        ...shift.value,
      }),
    ],
  });
}
