import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanExercise,
  IAutoMovieMotionHumanFoot,
} from "@automovie/interface";

import type { IStandingExerciseRow } from "./IStandingExerciseRow";
import type { IStandingExerciseStride } from "./IStandingExerciseStride";
import { standingExerciseFeet } from "./standingExerciseFeet";
import { standingExerciseLungeSteps } from "./standingExerciseLungeSteps";
import { standingExerciseStride } from "./standingExerciseStride";
import { standingExerciseStrideContact } from "./standingExerciseStrideContact";
import { standingExerciseToes } from "./standingExerciseToes";

/**
 * The forward lunge's repetition: the lead foot swings out over the first
 * quarter of the eccentric span and lands at `plant`, and from `lower` the
 * hips come down to the stride's bottom (`standingExerciseStride`) at
 * `bottom`; the hips rise again until `push`, and from `recover` the lead
 * foot swings back beside the other over the last quarter of the concentric
 * span to stand at `top` (the quarter-span swing is provisional).
 *
 * @param context The standing entry and the lunge.
 * @param tempo The spans.
 * @param top Seconds paused on top.
 * @returns The row.
 */
export function standingExerciseLunge(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanExercise.IParams>,
  tempo: IAutoMovieMotionHumanExercise.ITempo,
  top: number,
): IStandingExerciseRow {
  const stride: IStandingExerciseStride = standingExerciseStride(
    context,
    context.params.side ?? "right",
  );
  const reps: number[] = Array.from({ length: context.params.count ?? 3 }, (_, i: number) => i + 1);
  return {
    steps: standingExerciseLungeSteps(tempo, top, stride, stride.bottom),
    contacts: [
      standingExerciseToes(context, stride.trail),
      ...standingExerciseFeet(
        context,
        stride.lead,
        reps.map((n: number): IAutoMovieMotionHumanFoot.IPatternWindow<string> => ({
          leave: `eccentricStart${n}`,
          time: `top${n}`,
        })),
      ),
      ...reps.map(
        (n: number): IAutoMovieMotionHumanBase.ISupportContact<string> =>
          standingExerciseStrideContact(stride, `plant${n}`, `recover${n}`),
      ),
    ],
    balance: "free",
  };
}
