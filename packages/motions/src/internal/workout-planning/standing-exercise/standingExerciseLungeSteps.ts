import type {
  IAutoMovieMotionHumanExercise,
  IAutoMovieMotionHumanExerciseKey,
} from "@automovie/interface";

import type { StandingWorkoutStep } from "../standing-workout/StandingWorkoutStep";
import type { IStandingExerciseStride } from "./IStandingExerciseStride";

/**
 * A stepping lunge's legs: out to `plant`, down to `bottom`, up to `push`
 * and back to `top`, the foot swinging over a quarter of the eccentric and
 * of the concentric span.
 *
 * @param tempo The spans.
 * @param top Seconds paused on top.
 * @param stride The stance.
 * @param bottom The key at the bottom.
 * @returns The legs.
 */
export function standingExerciseLungeSteps(
  tempo: IAutoMovieMotionHumanExercise.ITempo,
  top: number,
  stride: IStandingExerciseStride,
  bottom: IAutoMovieMotionHumanExerciseKey.IKey,
): [StandingWorkoutStep, ...StandingWorkoutStep[]] {
  return [
    {
      leave: "eccentricStart",
      arrive: "plant",
      seconds: tempo.eccentricDuration * SWING,
      key: stride.planted,
    },
    {
      leave: "lower",
      arrive: "bottom",
      seconds: tempo.eccentricDuration * (1 - SWING),
      hold: tempo.bottomPauseDuration,
      key: bottom,
    },
    {
      leave: "concentricStart",
      arrive: "push",
      seconds: tempo.concentricDuration * (1 - SWING),
      key: stride.planted,
    },
    {
      leave: "recover",
      arrive: "top",
      seconds: tempo.concentricDuration * SWING,
      hold: top,
      key: stride.standing,
    },
  ];
}

/** The share of a lunge's eccentric or concentric span its foot swings. */
const SWING: number = 0.25;
