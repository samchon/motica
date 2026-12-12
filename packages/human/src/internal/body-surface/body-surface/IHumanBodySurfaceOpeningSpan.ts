import type { IAutoMovieHumanApertureSpan, IAutoMovieHumanBodyApertures } from "@automovie/interface";

/** A prepared opening with its admitted span on the body. */
export interface IHumanBodySurfaceOpeningSpan {
  opening: IAutoMovieHumanBodyApertures.IPrepared;
  span: IAutoMovieHumanApertureSpan.ISpan;
}
