import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSit,
  IAutoMovieResult,
} from "@automovie/interface";

import { withContactWarnings } from "../partner-contact/withContactWarnings";
import {
  AutoMovieMotionHumanAuthoring,
  AutoMovieMotionHumanBase,
  AutoMovieMotionHumanPhases,
} from "../../authoring/index";
import { UPPER_BODY_YIELDS } from "../entry-support/UPPER_BODY_YIELDS";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/**
 * Lowers the performer onto a chair, bench or stool and holds the seat.
 */
export function seatedTransitionsSit(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanSit.IParams>,
): IAutoMovieResult<IAutoMovieMotionHumanPrepared, IAutoMovieMotionError, IAutoMovieMotionHumanPrepared | null> {
  const admitted: ReturnType<typeof AutoMovieMotionHumanBase.prepareSeating> = AutoMovieMotionHumanBase.prepareSeating(context, context.params);
  if (admitted.value === null) return noHumanMotionValue(admitted);
  const seating: NonNullable<typeof admitted.value> = admitted.value;
  const clock: IAutoMovieResult<IAutoMovieMotionHumanPhases<"sit" | "start" | "end">, IAutoMovieMotionError, null> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [{ name: "sit", length: seating.end, fixed: true, event: false }],
    });
  if (!clock.success)
    return withContactWarnings({
      ...clock,
      errors: admitted.success ? clock.errors : [...admitted.errors, ...clock.errors],
    }, admitted);
  const phases: IAutoMovieMotionHumanPhases<"sit" | "start" | "end"> = clock.value;
  return withContactWarnings(AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: { ...admitted, value: seating.part, warnings: [] },
    parts: [],
    yields: UPPER_BODY_YIELDS,
    ...(admitted.success ? { interrupts: defineHumanCuts({
      rows: [
        {
          target: "stand",
          window: { start: 0, end: "commit" },
          blend: "deliberate",
        },
        {
          target: "rise",
          window: { start: "seatContact", end: 1 },
          blend: "deliberate",
        },
        { target: "shift", window: { start: "seated", end: 1 } },
        { target: "any", window: { start: "seated", end: 1 } },
      ],
    }),
    ...(admitted.value.decisive === undefined ? {} : { decisive: admitted.value.decisive }),
    } : {}),
  }), admitted, clock);
}
