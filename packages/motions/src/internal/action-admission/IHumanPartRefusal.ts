import type { IAutoMovieMotionError } from "@automovie/interface";

/** The first incompatible part, counting the base at index zero. */
export interface IHumanPartRefusal {
  readonly part: number;
  readonly finding: IAutoMovieMotionError;
}
