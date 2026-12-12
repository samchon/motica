import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPosture,
  IAutoMovieResult,
  IAutoMovieRigidTransform,
} from "@automovie/interface";

/** The observed frame during preparation of the played stroke. */
export interface IObservedReachFit {
  last: number;
  delta(
    posture: IAutoMovieMotionHumanPosture,
    time: number,
  ): IAutoMovieResult<IAutoMovieRigidTransform | undefined, IAutoMovieMotionError, null>;
}
