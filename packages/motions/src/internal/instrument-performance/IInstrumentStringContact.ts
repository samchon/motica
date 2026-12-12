import type { IAutoMovieMotionError, IAutoMovieResult } from "@automovie/interface";

/** A string's signed offsets along its own +X, in metres. */
export interface IInstrumentStringContact {
  /** The offset at which the named fret stops the string. */
  stop(fret: number, filmTime?: number): IAutoMovieResult<number, IAutoMovieMotionError, null>;

  /** The offset of the sounding point over the soundboard. */
  sound(filmTime?: number): IAutoMovieResult<number, IAutoMovieMotionError, null>;
}
