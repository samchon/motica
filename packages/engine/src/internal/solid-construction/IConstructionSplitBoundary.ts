import type {
  AutoMovieVector3Tuple,
  IAutoMovieSolidSurface,
  IAutoMovieSolidCycle,
} from "@automovie/interface";

/** A regular parent cut prepared for one realization, with its chart maps. */
export interface IConstructionSplitBoundary {
  /** Local strip chart with the cut at station zero. */
  surface: IAutoMovieSolidSurface;

  /** End-section normal out of the retained host, or the plane cut normal. */
  normal: AutoMovieVector3Tuple;

  /** Direction from the retained host into the split. */
  out: 1 | -1;

  /** The cut's address in the original host chart, in mm. */
  at: NonNullable<IAutoMovieSolidCycle.ICycle["along"]>;
}
