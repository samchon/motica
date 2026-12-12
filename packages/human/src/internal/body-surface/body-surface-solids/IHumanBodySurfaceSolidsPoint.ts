import type {
  AutoMovieVector3Tuple,
  IAutoMovieSolidBody,
  IAutoMovieSolidSurface,
} from "@automovie/interface";

/** A published boundary point read from its original surface. */
export interface IHumanBodySurfaceSolidsPoint {
  point: AutoMovieVector3Tuple;
  source: IAutoMovieSolidBody.IPublished["points"][number];
  surface: IAutoMovieSolidSurface;
}
