import type {
  AutoMovieHumanDigit,
  IAutoMovieMotionError,
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanHand,
  IAutoMovieMotionHumanPreparedJoint,
  IAutoMoviePose,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { Goals } from "./Goals";
import type { IDigitMiss } from "./IDigitMiss";

/** The prepared fit of a hand's digits to their requested contact points. */
export interface IInstrumentDigitFits {
  defaults: readonly IAutoMovieMotionHumanDefault.IUse[];
  offsets(pose: IAutoMoviePose): ReadonlyMap<IAutoMovieMotionHumanHand.DigitSurface, IAutoMovieVector3>;
  misses(pose: IAutoMoviePose, goals: Goals): readonly IDigitMiss[];
  preparePointFit(): (pose: IAutoMoviePose, goals: Goals, misses: readonly IDigitMiss[]) => IAutoMoviePose;
  verify(
    pose: IAutoMoviePose,
    at: number,
    goals: Goals,
    axis: (digit: AutoMovieHumanDigit) => string,
    measured?: readonly IDigitMiss[],
  ): IAutoMovieResult<undefined, IAutoMovieMotionError, null>;
  certify(
    tracks: readonly IAutoMovieMotionHumanPreparedJoint[],
    poses: readonly IAutoMoviePose[],
    start: number,
    end: number,
  ): IAutoMovieResult<undefined, IAutoMovieMotionError, null>;
}
