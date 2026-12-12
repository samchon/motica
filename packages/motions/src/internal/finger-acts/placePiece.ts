import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanCustody } from "../../authoring/AutoMovieMotionHumanCustody";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import type { AutoMovieMotionHumanFingerActs } from "../../handling/AutoMovieMotionHumanFingerActs";
import { recoveredCuts } from "./recoveredCuts";

/** Place the entered piece and separate the landing and release cues. */
export function placePiece(
  context: IAutoMovieMotionHumanActionContext<AutoMovieMotionHumanFingerActs.IPiecePlacement>,
  family: "dealCard" | "countMoney",
  landed: "cardLanded" | "pieceLanded",
  released: "cardDealt" | "pieceCounted",
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { piece, side, bearing, target, approach, hold, recover }: AutoMovieMotionHumanFingerActs.IPiecePlacement =
    context.params;
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"approach" | typeof landed | typeof released>> = AutoMovieMotionHumanPhases.sequenceResult(context, {
    phases: [
      { name: "approach", length: approach, fixed: true, event: false },
      { name: landed, length: hold, fixed: true },
      { name: released, length: recover, fixed: true },
    ],
  });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  const prepared: ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> = AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, { phases }),
    parts: [
      AutoMovieMotionHumanCustody.place(context, {
        phases,
        prop: piece,
        side,
        target: { type: "rest", on: target },
        ...(bearing === undefined ? {} : { via: bearing }),
        start: "start",
        time: landed,
        holdEnd: released,
        end: "end",
        recourse: [],
      }),
    ],
    family,
    decisive: released,
    interrupts: recoveredCuts(released),
  });
  return clock.warnings === undefined ? prepared : {
    ...prepared, warnings: [...clock.warnings, ...(prepared.warnings ?? [])],
  };
}
