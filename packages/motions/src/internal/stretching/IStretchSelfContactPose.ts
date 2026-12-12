import type {
  IAutoMovieMotionHumanBase,
  IAutoMovieMotionHumanExerciseKey,
  IAutoMovieMotionHumanFitGoals,
} from "@automovie/interface";

/** Preferred posture and concurrent self-contact constraints for the active stretch. */
export interface IStretchSelfContactPose {
  key: IAutoMovieMotionHumanExerciseKey.IKey;
  contacts: readonly Omit<IAutoMovieMotionHumanBase.ISelfSupportContact, "start" | "end">[];
  angles?: readonly IAutoMovieMotionHumanFitGoals.IAngle[];
}
