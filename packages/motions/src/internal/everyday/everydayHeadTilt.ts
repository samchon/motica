import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanHeadTilt,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanLook } from "../../authoring/AutoMovieMotionHumanLook";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { HumanMotionBound } from "../human-refusal-diagnostics/HumanMotionBound";

/**
 * Tilt the head toward one shoulder, hold, and return, over the entry
 * posture or a carrier that yields its head.
 */
export function everydayHeadTilt(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanHeadTilt>,
): IAutoMovieMotionHumanPrepared {
  const { duration, manner } = context.params;
  const degrees: number = HumanMotionBound.within(
    "degrees",
    context.params.degrees,
    -20,
    20,
    "degrees",
  );
  const [third]: [number] = AutoMovieMotionHumanPhases.partition(
    HumanMotionBound.least(
      "seconds",
      duration ?? 0.9,
      0.6,
      "s",
    ),
    [1 / 3],
  );
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "strokeStart" | "stroke" | "strokeEnd" | "end" | "ready" | "relax"
  > = AutoMovieMotionHumanPhases.sequence(context, {
    ...(duration === undefined && manner !== undefined ? { manner } : {}),
    phases: [
      { name: "strokeStart", length: third, fixed: true },
      { name: "stroke", length: third, still: true },
      { name: "strokeEnd", length: third, fixed: true },
    ],
    names: { start: "ready", strokeEnd: "relax" },
  });
  return AutoMovieMotionHumanAuthoring.prepare(context, {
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
        roll: degrees,
        toward: "right",
      }),
    ],
  });
}
