import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanExercise,
} from "@automovie/interface";

import type { IStandingExerciseRow } from "./IStandingExerciseRow";
import type { IStandingExerciseStride } from "./IStandingExerciseStride";
import { standingExerciseFeet } from "./standingExerciseFeet";
import { standingExerciseStride } from "./standingExerciseStride";
import { standingExerciseStrideContact } from "./standingExerciseStrideContact";
import { standingExerciseToes } from "./standingExerciseToes";

/**
 * The split squat's set: the lead foot steps once into the lunge's split
 * stance (`standingExerciseStride`) over 0.5 s from `enter`, and
 * each repetition lowers the hips to the stride's bottom over the eccentric
 * span and rises to the straddle over the concentric one with both feet
 * kept; after the last, the lead foot steps back beside the other from
 * `release`, lands at `relax` and stands the pause on top (provisional; the
 * step is a walking step's swing).
 *
 * @param context The standing entry and the split squat.
 * @param tempo The spans.
 * @param top Seconds paused on top, greater than zero.
 * @returns The row.
 */
export function standingExerciseSplitSquat(
  context: IAutoMovieMotionHumanActionContext<IAutoMovieMotionHumanExercise.IParams>,
  tempo: IAutoMovieMotionHumanExercise.ITempo,
  top: number,
): IStandingExerciseRow {
  const stride: IStandingExerciseStride = standingExerciseStride(
    context,
    context.params.side ?? "right",
  );
  return {
    enter: { seconds: STEP, key: stride.planted },
    steps: [
      {
        leave: "eccentricStart",
        arrive: "bottom",
        seconds: tempo.eccentricDuration,
        hold: tempo.bottomPauseDuration,
        key: stride.bottom,
      },
      {
        leave: "concentricStart",
        arrive: "top",
        seconds: tempo.concentricDuration,
        hold: top,
        key: stride.planted,
      },
    ],
    release: { type: "step", seconds: STEP, key: stride.standing, settle: top },
    contacts: [
      standingExerciseToes(context, stride.trail),
      ...standingExerciseFeet(context, stride.lead, [{ leave: "enter", time: "relax" }]),
      standingExerciseStrideContact(stride, "eccentricStart1", "release"),
    ],
    balance: "free",
  };
}

/** Seconds the lead foot swings into or out of the stance. */
const STEP: number = 0.5;
