import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

/** A measured deviation whose observation can supply the inserted key. */
export interface IHumanFittedKeySample<K> {
  /** Distance from the fitted curve, in shares of the error limit. */
  error: number;
  /** Fit only if the refinement selects this exact second. */
  fit(): IAutoMovieResult<K, IAutoMovieMotionError, K | null>;
}
