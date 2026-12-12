import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanFoot,
} from "@automovie/interface";

import { AutoMovieMotionHumanFoot } from "../../../authoring/AutoMovieMotionHumanFoot";
import { standingExerciseToes } from "./standingExerciseToes";

/**
 * A foot's support on its entry place around the windows it leaves that place
 * in: borne from the act's start to the first window's departure, between one
 * window's return and the next's departure, and from the last return to the
 * act's end.
 *
 * @param context The standing entry.
 * @param side The foot.
 * @param away The windows the foot is off its entry place, in order: it
 *   leaves at `leave` and stands there again from `time`.
 * @param point The point that bears: the ball, or the toes, flat on the floor
 *   under a heel free to rise (`standingExerciseToes`); the sole when absent.
 * @returns The foot's entry supports.
 */
export function standingExerciseFeet(
  context: IAutoMovieMotionHumanActionContext,
  side: AutoMovieHumanSide,
  away: readonly IAutoMovieMotionHumanFoot.IPatternWindow<string>[],
  point?: "ball" | "toe",
): IAutoMovieMotionHumanBase.ISupportContact<string>[] {
  const entry: IAutoMovieMotionHumanBase.ISupportContact<string> =
    point === "toe"
      ? standingExerciseToes(context, side)
      : AutoMovieMotionHumanFoot.entryContact<string>(context, side, point);
  return [undefined, ...away].map(
    (
      before: IAutoMovieMotionHumanFoot.IPatternWindow<string> | undefined,
      index: number,
    ): IAutoMovieMotionHumanBase.ISupportContact<string> => {
      const after: IAutoMovieMotionHumanFoot.IPatternWindow<string> | undefined = away[index];
      return {
        ...entry,
        ...(before === undefined ? {} : { start: before.time }),
        ...(after === undefined ? {} : { end: after.leave }),
      };
    },
  );
}
