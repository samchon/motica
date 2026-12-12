import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IHumanFittedKeySample } from "./IHumanFittedKeySample";

/** Measure path error in shares of its bound or report the failed observation. */
export type HumanFittedKeyProbe<K = never> = (
  time: number,
) => number | IAutoMovieResult<number | IHumanFittedKeySample<K>, IAutoMovieMotionError, null>;
