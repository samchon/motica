import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

import type { IHumanFittedKeyPath } from "./IHumanFittedKeyPath";

/** Fit the key at an authored second or identify the failed constraint. */
export interface IHumanFittedKeyChecked<K> extends IHumanFittedKeyPath<K> {
  type: "checked";
  /** Keys already placed for the leading seconds of `times`, in order. */
  opening?: readonly K[];
  fitResult(time: number): IAutoMovieResult<K, IAutoMovieMotionError, K | null>;
}
