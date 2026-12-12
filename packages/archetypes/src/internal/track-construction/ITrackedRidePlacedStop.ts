import type { IAutoMovieSurface, IAutoMovieTransform } from "@automovie/interface";

/** The platform and threshold shared by stop names at one rail mark. */
export interface ITrackedRidePlacedStop {
  surface: IAutoMovieSurface;
  threshold: IAutoMovieTransform;
}
