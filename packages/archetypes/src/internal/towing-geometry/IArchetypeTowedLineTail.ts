import type { IAutoMovieVector3 } from "@automovie/interface";

/** The last segment of an authored tow line in world space. */
export interface IArchetypeTowedLineTail {
  readonly from: IAutoMovieVector3;
  readonly to: IAutoMovieVector3;
}
