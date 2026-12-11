import { defineHumanCuts } from "../action-cuts/defineHumanCuts";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanPrepared,
  IAutoMovieMotionHumanSit,
  IAutoMovieResult,
} from "@automovie/interface";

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
  const admitted = AutoMovieMotionHumanBase.prepareSeating(context, context.params);
  if (admitted.value === null) return noHumanMotionValue(admitted);
  const seating = admitted.value;
  const phases: IAutoMovieMotionHumanPhases<"sit" | "start" | "end"> =
    AutoMovieMotionHumanPhases.sequence(context, {
      phases: [{ name: "sit", length: seating.end, fixed: true, event: false }],
    });
  const value = AutoMovieMotionHumanAuthoring.prepare(context, {
    phases,
    base: seating.part,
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
  });
  return { ...admitted, value };
}
