import type {
  IAutoMovieMotionHumanPhases,
  IAutoMovieMotionHumanVariation,
} from "@automovie/interface";

/**
 * A row's legs with each moving leg's seconds as a range, so each repetition
 * takes its own trial of them.
 *
 * The row's seconds stay the nominal pace at every skill, since a workout's
 * tempo is prescribed rather than learned. A novice's repetitions stray 10 %
 * from it and an elite's 4 %, half of it the performer's own habit
 * (provisional). A held leg of zero seconds stays exactly zero.
 *
 * @template Key The legs' keys.
 * @param kind The row, which keys each leg's range.
 * @param steps The row's legs.
 * @returns The legs with ranged seconds.
 */
export function varyStandingWorkoutSteps<Key>(
  kind: string,
  steps: readonly [
    IAutoMovieMotionHumanPhases.IRepeatedStep<Key>,
    ...IAutoMovieMotionHumanPhases.IRepeatedStep<Key>[],
  ],
): [IAutoMovieMotionHumanPhases.IRepeatedStep<Key>, ...IAutoMovieMotionHumanPhases.IRepeatedStep<Key>[]] {
  return steps.map((step: IAutoMovieMotionHumanPhases.IRepeatedStep<Key>): IAutoMovieMotionHumanPhases.IRepeatedStep<Key> =>
    typeof step.seconds !== "number" || step.seconds === 0
      ? step
      : {
          ...step,
          seconds: {
            type: "range",
            range: {
              key: `workout.${kind}.${step.leave}`,
              novice: step.seconds,
              elite: step.seconds,
              unit: "s",
              axis: "timing",
              scatter: SCATTER,
              source: SOURCE,
            },
          },
        },
  ) as [IAutoMovieMotionHumanPhases.IRepeatedStep<Key>, ...IAutoMovieMotionHumanPhases.IRepeatedStep<Key>[]];
}

const SCATTER: readonly [number, number] = [0.1, 0.04];

const SOURCE: IAutoMovieMotionHumanVariation.IRange["source"] = {
  type: "provisional",
  missing:
    "the repetition-to-repetition spread of a leg's seconds in novice and trained lifters at a prescribed tempo",
};
