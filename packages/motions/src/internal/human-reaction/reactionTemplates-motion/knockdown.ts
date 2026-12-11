import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanKnockdown,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import { admitHumanNumericRange } from "../../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../../partner-contact/withContactWarnings";

/**
 * Go down backward when the legs give way: sit onto the floor, fall back to
 * lie supine, and stay down.
 *
 * @returns The realized descent or its phase, hold and floor findings.
 * @mechanics delegated
 */
export function knockdown(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanKnockdown.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const hold: ReturnType<typeof admitHumanNumericRange> =
    admitHumanNumericRange("hold", context.params.hold ?? 1, {
      kind: "range", minimum: 0, maximum: null, unit: "s",
    });
  if (!hold.success) return hold;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<
    "falling" | "seated" | "down", "stroke" | "relax"
  >> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    ...(context.params.manner === undefined ? {} : { manner: context.params.manner }),
    names: { seated: "stroke", down: "relax" },
    phases: [
      {
        name: "falling",
        length: {
          type: "range",
          range: {
            key: "knockdown.seated",
            novice: 0.45,
            elite: 0.45,
            unit: "s",
            axis: "timing",
            scatter: [0.1, 0.1],
            source: {
              type: "provisional",
              missing: "a measured knockdown seat-contact time",
            },
          },
        },
        fixed: true,
        event: false,
      },
      {
        name: "seated",
        length: {
          type: "range",
          range: {
            key: "knockdown.roll",
            novice: 0.65,
            elite: 0.65,
            unit: "s",
            axis: "timing",
            scatter: [0.15, 0.1],
            source: {
              type: "provisional",
              missing: "a measured time from a seated landing to lying",
            },
          },
        },
        fixed: true,
      },
      { name: "down", length: hold.value, still: true },
    ],
  });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "falling" | "seated" | "stroke" | "down" | "relax" | "end"
  > = clock.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    physical: true,
    physicalWindow: { start: 0, end: phases.time("down") },
    // A knocked-down performer stays down for the count.
    interrupts: {},
    // A reaction interrupts whatever the body was doing, at any instant.
    accepts: defineHumanCuts({
      rows: [{ target: "any", window: "anytime", blend: "reflex" }],
    }),
    phases,
    base: AutoMovieMotionHumanBase.lieDown(context, {
      phases,
      start: "start",
      route: [
        { posture: "sit", time: "seated" },
        { posture: "supine", time: "down" },
      ],
    }),
    parts: [],
    decisive: "seated",
  }), clock);
}
