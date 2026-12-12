import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { HumanFittedKeyProbe } from "./HumanFittedKeyProbe";

/** Mandatory keys and the verifier for a candidate path. */
export interface IHumanFittedKeyPath<K> {
  /** At least two strictly increasing action seconds. */
  times: readonly number[];

  /** Prepare one check for this set of keys, with a maximum allowed error of one. */
  error(
    keys: readonly K[],
    times: readonly number[],
  ): HumanFittedKeyProbe<K> | IAutoMovieResult<HumanFittedKeyProbe<K>, IAutoMovieMotionError, null>;
}
