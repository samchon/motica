import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanStand,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { UPPER_BODY_YIELDS } from "../entry-support/UPPER_BODY_YIELDS";
import { STAND_SECONDS } from "../locomotion/STAND_SECONDS";
import { STAND_SETTLE } from "../locomotion/STAND_SETTLE";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";
import { withContactWarnings } from "../partner-contact/withContactWarnings";

/**
 * Stand quietly for `hold` seconds (1.5 when absent): both feet planted
 * where the entry left them (or landed beside each other from the air), the
 * pelvis settling over them in up to 0.5 s, the free arms hanging relaxed
 * and the body swaying a few millimetres. Existing held props stay in grip.
 */
export function everydayStand(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanStand.IParams>,
  side: AutoMovieHumanSide,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const { hold = STAND_SECONDS, sway, on }: IAutoMovieMotionHumanStand.IParams = context.params;
  const duration: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("hold", hold, {
    kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "s",
  });
  if (!duration.success) return duration;
  const settle: IAutoMovieMotionHumanPhases.IFittedDuration =
    AutoMovieMotionHumanPhases.fit(hold, STAND_SETTLE);
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<"settling" | "settled">> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "settling", length: settle.opening, fixed: true, event: false },
        { name: "settled", length: settle.remaining, fixed: true },
      ],
    });
  if (!clock.success) return clock;
  const phases: typeof clock.value = clock.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    // Every action can cut into the stand at any point in its duration.
    interrupts: {
      any: [{ window: { start: 0, end: 1 }, kind: "inertialize", entry: 0 }],
    },
    // Parts a simultaneous action can move while the stance holds.
    yields: UPPER_BODY_YIELDS,
    phases,
    base: AutoMovieMotionHumanBase.stand(context, {
      phases,
      side,
      ...(sway === undefined ? {} : { sway }),
      ...(on === undefined ? {} : { on: on.prop }),
    }),
    parts: [],
  }), clock);
}
