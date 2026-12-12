import type {
  IAutoMovieMotionHumanExerciseKey,
} from "@automovie/interface";

import { standingWorkoutArms } from "./standingWorkoutArms";
import { standingWorkoutLegs } from "./standingWorkoutLegs";
import { standingWorkoutPitched } from "./standingWorkoutPitched";

/** The snatch's wide-grip start over the bar, the shoulders ahead of it. */
export const STANDING_WORKOUT_SNATCH_START: IAutoMovieMotionHumanExerciseKey.IKey =
  standingWorkoutPitched(60, 0, {
    ...standingWorkoutLegs(117, 85, 28),
    ...standingWorkoutArms([60, 30, 0], 3),
  });
