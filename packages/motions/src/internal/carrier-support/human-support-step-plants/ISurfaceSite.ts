import type {
  IAutoMovieAffordance,
  IAutoMovieMotionHumanPropReader,
} from "@automovie/interface";

/** An authored support surface and its displayed site reader. */
export interface ISurfaceSite {
  item: IAutoMovieAffordance;
  read: ReturnType<NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>> | undefined;
}
