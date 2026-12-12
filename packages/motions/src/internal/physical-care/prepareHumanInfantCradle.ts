import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IAutoMovieResult, IAutoMovieMotionError } from "@automovie/interface";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
} from "@automovie/interface";

import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanCustody,
  AutoMovieMotionHumanPhases,
} from "../../authoring";
import type { AutoMovieMotionHumanTasks } from "../../tasks/AutoMovieMotionHumanTasks";
import { admitHumanEntryHeld } from "../action-entry/requireHumanEntryHeld";
import { admitHumanEntryFreeHand } from "../action-entry/requireHumanEntryFreeHand";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Plan the infant's cradle and its entry custody. */
export function prepareHumanInfantCradle(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanTasks.IHoldInfant>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { prop, hand, approachSeconds, holdSeconds, sway }: AutoMovieMotionHumanTasks.IHoldInfant =
    context.params;
  const grasp: ReturnType<typeof admitHumanEntryHeld> = admitHumanEntryHeld(context, {
    prop,
    side: hand,
    axis: "prop",
  });
  if (!grasp.success) return grasp;
  const crook: AutoMovieHumanSide = grasp.value;
  const support: ReturnType<typeof admitHumanEntryFreeHand> = admitHumanEntryFreeHand(context, {
    side: crook === "left" ? "right" : "left",
    axis: "hand",
  });
  if (!support.success) return support;
  const approach: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("approachSeconds", approachSeconds, {
    kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum",
  });
  if (!approach.success) return approach;
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<
    "start" | "approach" | "held" | "relax" | "end"
  >, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "approach", length: approach.value, fixed: true, event: false },
      { name: "held", length: holdSeconds, fixed: true, event: false },
      { name: "relax", length: 0, fixed: true },
    ],
  });
  if (!timing.success) return withContactWarnings(timing, grasp, support, approach);
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "approach" | "held" | "relax" | "end"
  > = timing.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.cradle(context, {
        phases,
        time: "held",
        prop,
        crook,
        sway,
      }),
    ],
    decisive: "held",
    family: "holdInfant",
    interrupts: defineHumanCuts({
      rows: [
        { target: "any", window: { start: "relax", end: 1 }, keep: ["grip"] },
      ],
    }),
  }), grasp, support, approach, timing);
}
