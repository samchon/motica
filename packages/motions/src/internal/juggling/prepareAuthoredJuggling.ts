import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPreparedCuts,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanJuggling } from "../../exercise/AutoMovieMotionHumanJuggling";

/** Prepare the entry and toss windows on the authored clock. */
export function prepareAuthoredJuggling(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanJuggling.IParams>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { prepare, perform, ...pattern }: AutoMovieMotionHumanJuggling.IParams = context.params;
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "prepare" | "juggling" | "end" | "relax"
  > = AutoMovieMotionHumanPhases.sequence(context, {
    phases: [
      { name: "prepare", length: prepare, fixed: true, event: false },
      { name: "juggling", length: perform, fixed: true, event: false },
    ],
    names: { end: "relax" },
  });
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family: "juggle",
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.juggle(context, {
        ...pattern,
        phases,
        start: "juggling",
      }),
    ],
    decisive: "relax",
    interrupts: CUTS,
  });
}

const CUTS: IAutoMovieMotionHumanPreparedCuts = defineHumanCuts({
  rows: [
    { target: "stand", window: "fromRelax", blend: "smooth" },
    { target: "juggle", window: "fromRelax", blend: "smooth" },
  ],
});
