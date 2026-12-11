import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanSceneStillResponse,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { STAND_SETTLE } from "../locomotion/STAND_SETTLE";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { humanValidationFailure } from "../human-refusal-diagnostics/humanValidationFailure";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/** Hold the listener's displayed standing pose over the response window. */
export function sceneResponseStill(
  context: IAutoMovieMotionHumanActionContext<
    Pick<IAutoMovieMotionHumanSceneStillResponse, "hold">
  >,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const hold: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange(
    "hold", context.params.hold, { kind: "range", minimum: 0, maximum: null, unit: "s", open: "minimum" },
  );
  if (!hold.success) return humanValidationFailure(context, hold.errors);
  // Keep the stand's settled cue on the same clock as before.
  const settle: ReturnType<typeof AutoMovieMotionHumanPhases.fit> =
    AutoMovieMotionHumanPhases.fit(hold.value, STAND_SETTLE);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"settling" | "settled">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "settling", length: settle.opening, fixed: true, event: false },
        { name: "settled", length: settle.remaining, fixed: true },
      ],
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<"start" | "settling" | "settled" | "end"> = clock.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: AutoMovieMotionHumanBase.entered(context, {
      phases,
      standing: true,
    }),
    parts: [],
    interrupts: {
      any: [{ window: { start: 0, end: 1 }, kind: "inertialize", entry: 0 }],
    },
    yields: [
      "head",
      "leftHand",
      "rightHand",
      "leftArm",
      "rightArm",
      "trunkTurn",
    ],
  }), clock);
}
