import { withContactWarnings } from "../partner-contact/withContactWarnings";
import type { IAutoMovieResult, IAutoMovieMotionError } from "@automovie/interface";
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
  const timing: IAutoMovieResult<IAutoMovieMotionHumanPhases<
    "start" | "prepare" | "juggling" | "end" | "relax"
  >, IAutoMovieMotionError, null> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "prepare", length: prepare, fixed: true, event: false },
      { name: "juggling", length: perform, fixed: true, event: false },
    ],
    names: { end: "relax" },
  });
  if (!timing.success) return timing;
  const phases: IAutoMovieMotionHumanPhases<
    "start" | "prepare" | "juggling" | "end" | "relax"
  > = timing.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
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
  }), timing);
}

const CUTS: IAutoMovieMotionHumanPreparedCuts = defineHumanCuts({
  rows: [
    { target: "stand", window: "fromRelax", blend: "smooth" },
    { target: "juggle", window: "fromRelax", blend: "smooth" },
  ],
});
