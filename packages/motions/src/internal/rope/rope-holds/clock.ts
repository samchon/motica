import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionManner,
  IAutoMovieResult,
} from "@automovie/interface";

import { AutoMovieMotionHumanPhases } from "../../../authoring/AutoMovieMotionHumanPhases";
import type { IClock } from "./IClock";
import type { IStep } from "./IStep";
import { OPEN } from "./OPEN";

/**
 * Lay the crossing's stances on one clock: the move into each stance takes
 * its seconds, its name is the instant it is reached, and the last is
 * reached at the end (its name kept as an alias).
 * Parameter context: The crossing's context.
 * Parameter steps: The stances in order, each named by its `at`.
 * Parameter manner: The performer's manner, which varies each move.
 * Returns: The phases and the stances, the last at `end`.
 */
export function clock(
  context: IAutoMovieMotionHumanActionContext,
  steps: readonly IStep[],
  manner: IAutoMovieMotionManner | undefined,
): IAutoMovieResult<IClock, IAutoMovieMotionError, null> {
  const names: string[] = steps.map((step: IStep): string => step.stance.time);
  const timed: ReturnType<typeof AutoMovieMotionHumanPhases.sequenceResult<string, string>> =
    AutoMovieMotionHumanPhases.sequenceResult<string, string>(context, {
      phases: steps.map(
        (step: IStep, i: number): IAutoMovieMotionHumanPhases.IPhase<string> => ({
          name: i === 0 ? OPEN : names[i - 1]!,
          length: step.duration,
          ...(i === 0 ? { event: false } : {}),
          ...(step.fixed === true ? { fixed: true } : {}),
        }),
      ),
      names: { end: names.at(-1)! },
      ...(manner === undefined ? {} : { manner }),
    });
  if (!timed.success) return timed;
  const value: IClock = {
    phases: timed.value,
    stances: steps.map(
      (step: IStep, i: number): IAutoMovieMotionHumanBase.IHangStance<string> =>
        i === steps.length - 1 ? { ...step.stance, time: "end" } : step.stance,
    ),
  };
  return { ...timed, value };
}
