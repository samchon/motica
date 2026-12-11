import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHeadTilt,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanLook } from "../../authoring/AutoMovieMotionHumanLook";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../partner-contact/withContactWarnings";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";

/**
 * Tilt the head toward one shoulder, hold, and return, over the entry
 * posture or a carrier that yields its head.
 */
export function everydayHeadTilt(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHeadTilt>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { duration, manner }: IAutoMovieMotionHumanHeadTilt = context.params;
  const degrees: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "degrees", context.params.degrees, { kind: "range", minimum: -20, maximum: 20, unit: "degrees" },
  );
  const seconds: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "seconds", duration ?? 0.9, { kind: "range", minimum: 0.6, maximum: null, unit: "s" },
  );
  if (!degrees.success || !seconds.success)
    return humanValidationFailure(context, [
      ...(degrees.success ? [] : degrees.errors),
      ...(seconds.success ? [] : seconds.errors),
    ]);
  const [third]: [number] = AutoMovieMotionHumanPhases.partition(seconds.value, [1 / 3]);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"strokeStart" | "stroke" | "strokeEnd", "ready" | "relax">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
    ...(duration === undefined && manner !== undefined ? { manner } : {}),
    phases: [
      { name: "strokeStart", length: third, fixed: true },
      { name: "stroke", length: third, still: true },
      { name: "strokeEnd", length: third, fixed: true },
    ],
    names: { start: "ready", strokeEnd: "relax" },
  });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    overlay: true,
    interrupts: defineHumanCuts({
      rows: [{ target: "any", window: "anytime", blend: "smooth" }],
    }),
    accepts: defineHumanCuts({
      rows: [{ target: "any", window: "anytime", blend: "smooth" }],
    }),
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanLook.tilt(context, {
        phases,
        start: "start",
        end: "end",
        rise: third,
        fall: third,
        roll: degrees.value,
        toward: "right",
      }),
    ],
  }), clock);
}
