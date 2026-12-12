import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanLogRoll,
} from "@automovie/interface";

import { AutoMovieMotionHumanAuthoring } from "../../authoring/AutoMovieMotionHumanAuthoring";
import { AutoMovieMotionHumanBase } from "../../authoring/AutoMovieMotionHumanBase";
import { noHumanMotionValue } from "../human-refusal-diagnostics/noHumanMotionValue";

/** Roll a lying performer toward the chosen side and cut after settling. */
export function logRoll(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanLogRoll>,
): ReturnType<typeof AutoMovieMotionHumanAuthoring.prepareResult> {
  const roll: ReturnType<typeof AutoMovieMotionHumanBase.prepareLogRoll> = AutoMovieMotionHumanBase.prepareLogRoll(
    context,
    context.params,
  );
  if (roll.value === null) return noHumanMotionValue(roll);
  if (!roll.success)
    return AutoMovieMotionHumanAuthoring.prepareResult(context, {
      phases: { end: roll.value.phases.end, events: () => [] },
      base: { ...roll, value: roll.value.base },
      parts: [],
    });
  const { phases, base, part }: IAutoMovieMotionHumanLogRoll.IPrepared = roll.value;
  return AutoMovieMotionHumanAuthoring.prepareResult(context, {
    phases,
    base: { ...roll, value: base },
    parts: [part],
    decisive: "rolled",
    interrupts: {
      any: [
        { window: { start: "settled", end: 1 }, kind: "inertialize", entry: 0 },
      ],
    },
  });
}
