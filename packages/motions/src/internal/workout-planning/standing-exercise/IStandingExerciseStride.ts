import type {
  AutoMovieHumanSide,
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanExerciseKey,
} from "@automovie/interface";

/** A lunge's split stance led by one foot. */
export interface IStandingExerciseStride {
  /** The foot that steps ahead. */
  lead: AutoMovieHumanSide;

  /** The foot that stays on its ball. */
  trail: AutoMovieHumanSide;

  /** Where the lead foot lands. */
  step: IAutoMovieMotionHumanBase.IFootfall<string>;

  /** Standing on both entry places. */
  standing: IAutoMovieMotionHumanExerciseKey.IKey;

  /** Straddling the step with the hips high. */
  planted: IAutoMovieMotionHumanExerciseKey.IKey;

  /** The lunge's bottom. */
  bottom: IAutoMovieMotionHumanExerciseKey.IKey;
}
