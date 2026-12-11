import type { AutoMovieEngineMotionProfile } from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanBaseSwung,
  IAutoMovieMotionHumanEntryState,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

/**
 * A hanging pendulum swing prepared once from its stationary grips.
 */
export interface IBaseHangingSwingPlan {
  /** The measured swing: its period and its lowest-point hip speed. */
  measure: IAutoMovieMotionHumanBaseSwung;

  /** The pendulum's angle profile, degrees from rest, by second. */
  profile: AutoMovieEngineMotionProfile.IPendulumPlan;

  /** The hinge's pivot, the first grip's world point, metres. */
  pivot: IAutoMovieVector3;

  /** The hinge's horizontal unit axis. */
  axis: IAutoMovieVector3;

  /** The body's opening angle about the axis at the entry, degrees. */
  opening: number;

  /** The entry's grip supports the swing keeps. */
  supports: readonly IAutoMovieMotionHumanEntryState.ISupport[];

  /** Admit the original stationary grips through the ending action second. */
  admitEnd(end: number): IAutoMovieResult<undefined, IAutoMovieMotionError, null>;
}
