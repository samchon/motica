import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanTypeText,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../authoring/AutoMovieMotionHumanPhases";
import { AutoMovieMotionHumanVariation } from "../../authoring/AutoMovieMotionHumanVariation";
import { prepareJitter as humanSkillPrepareJitter } from "../striking-timing/human-skill/prepareJitter";
import { INTERVAL } from "./type-text-timing/INTERVAL";
import type { ITypingTiming } from "./type-text-timing/ITypingTiming";
import { LEAD } from "./type-text-timing/LEAD";
import { admitHumanNumericRange } from "../human-refusal-diagnostics/admitHumanNumericRange";

/** Prepare the press instants before building the fingertip trajectories. */
export function typeTextTiming(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanTypeText.IParams>,
  count: number,
): IAutoMovieResult<ITypingTiming, IAutoMovieMotionError, null> {
  const pause: IAutoMovieMotionHumanTypeText.IPause | undefined =
    context.params.pauseAfter;
  if (pause !== undefined) {
    const key: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("pauseAfter.key", pause.key, {
      kind: "range", minimum: 1, maximum: null, whole: true, unit: "",
    });
    if (!key.success) return key;
    const between: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("pauseAfter.key", key.value, {
      kind: "range", minimum: 1, maximum: count - 1, unit: "",
    });
    if (!between.success) return between;
    const hold: ReturnType<typeof admitHumanNumericRange> = admitHumanNumericRange("pauseAfter.seconds", pause.duration, {
      kind: "range", minimum: 0, maximum: null, unit: "s",
    });
    if (!hold.success) return hold;
  }
  const { value: interval, use }: ReturnType<typeof AutoMovieMotionHumanVariation.quantity> = AutoMovieMotionHumanVariation.quantity(
    context,
    { range: INTERVAL },
  );
  const jitter: ReturnType<typeof humanSkillPrepareJitter> =
    humanSkillPrepareJitter(context.skill);
  const strokes: IAutoMovieMotionHumanPhases.IPhase[] = Array.from(
    { length: count },
    (_, i: number): IAutoMovieMotionHumanPhases.IPhase => ({
      name: `press${i + 1}`,
      // The occurrence's existing key stream keeps an unpaused take stable.
      length:
        jitter(context.random(`key${i}`), interval) +
        (pause?.key === i + 1 ? pause.duration : 0),
      fixed: true,
    }),
  );
  const clock: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string>> =
    AutoMovieMotionHumanPhases.sequenceResult(context, {
      phases: [
        { name: "lead", length: LEAD, fixed: true, event: false },
        ...strokes,
      ],
    });
  if (!clock.success) return clock;
  const phases: IAutoMovieMotionHumanPhases<string> = clock.value;
  return {
    ...clock,
    value: {
      duration: phases.end,
      events: phases.events(),
      interval,
      times: strokes.map((stroke: IAutoMovieMotionHumanPhases.IPhase): number => phases.time(stroke.name)),
      use,
    },
  };
}
