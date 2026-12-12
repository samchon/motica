import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";

/**
 * The range a helper's origin slides through on each axis of its parent's
 * frame, metres from its rest translation. Each axis's range holds zero, the
 * rest.
 */
export interface IAutoMovieHelperSlide {
  /** The least slide on each axis, at most zero. */
  min: IAutoMovieVector3;

  /** The greatest slide on each axis, at least zero. */
  max: IAutoMovieVector3;
}
