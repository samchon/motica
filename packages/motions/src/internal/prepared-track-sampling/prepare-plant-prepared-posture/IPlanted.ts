import type {
  IAutoMovieMotionHumanPosture,
  IAutoMovieMotionHumanResolveHumanPosture,
} from "@automovie/interface";

/**
 * A posture planted.
 */
export interface IPlanted {
  /** Findings from all plant fits on this sample. */
  admission?: IAutoMovieMotionHumanResolveHumanPosture.ISeeded["admission"];

  /** The posture. */
  posture: IAutoMovieMotionHumanPosture;

  /** The fits its planted limbs show. */
  seeds: IAutoMovieMotionHumanResolveHumanPosture.ISeeded["seeds"];
}
