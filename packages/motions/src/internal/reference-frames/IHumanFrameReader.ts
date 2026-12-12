import type {
  IAutoMovieMotionError,
  IAutoMovieMotionFrameSample,
  IAutoMovieRigidTransform,
  IAutoMovieResult,
} from "@automovie/interface";

/**
 * A prepared frame target read at an action second.
 */
export interface IHumanFrameReader {
  /** The displayed transform during playback of an admitted interval. */
  pose: (t: number) => IAutoMovieRigidTransform;

  /** The frame or its located findings. */
  at: (t: number) => IAutoMovieResult<IAutoMovieRigidTransform, IAutoMovieMotionError, null>;

  /** The frame and its motion, or the findings from their observations. */
  sample: (t: number) => IAutoMovieResult<IAutoMovieMotionFrameSample, IAutoMovieMotionError, null>;
}
