import type { IAutoMovieMotionHumanActionContext, IAutoMovieMotionHumanPhases } from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanHand } from "../../authoring/AutoMovieMotionHumanHand";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanDressing } from "../../dressing/AutoMovieMotionHumanDressing";

/** Time the two strokes and keep the named decisive cue at the requested stop. */
export function prepareSeparatingZipAction(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanDressing.ISeparatingZip>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { approach, firstStroke, secondStroke, settle, ...zip }: AutoMovieMotionHumanDressing.ISeparatingZip =
    context.params;
  const decisive: string = zip.direction === "close"
    ? "zipClosed"
    : "pinRemoved";
  type Phase = "approach" | "first" | "transfer" | "finish";
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<Phase, "relax">> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "approach", length: approach, fixed: true, event: false },
      { name: "first", length: firstStroke, fixed: true, event: false },
      { name: "transfer", length: secondStroke, fixed: true, event: false },
      { name: "finish", length: settle, fixed: true, event: false },
    ],
    names: { end: "relax" },
  });
  if (!timed.success) return timed;
  const phases: IAutoMovieMotionHumanPhases<Phase | "start" | "end" | "relax"> = timed.value;
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    family: "fasten",
    interrupts: {
      any: [
        { window: { start: "relax", end: 1 }, kind: "inertialize", entry: 0 },
      ],
    },
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanHand.separatingZip(context, {
        ...zip,
        phases,
        start: "start",
        first: "first",
        transfer: "transfer",
        finish: "finish",
      }),
    ],
    decisive,
  });
}
