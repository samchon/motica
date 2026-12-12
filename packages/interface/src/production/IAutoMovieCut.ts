import type { IAutoMovieSequence } from "../cinematics/IAutoMovieSequence";
import type { IAutoMovieConstraintError } from "../errors/IAutoMovieConstraintError";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";

/** Editorial validation of a cut and its source-shot requirements. */
export type IAutoMovieCut = IAutoMovieResult<IAutoMovieCut.IData, IAutoMovieConstraintError, null>;

export namespace IAutoMovieCut {
  /** Edited timeline ready for playback. */
  export interface IData {
    /** The cut list in the authored order. */
    sequence: IAutoMovieSequence;

    /** Output seconds including trims, playback rates and transition overlaps. */
    runtime: number;
  }
}
