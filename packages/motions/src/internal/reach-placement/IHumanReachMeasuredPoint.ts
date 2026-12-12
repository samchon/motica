import type {
  IAutoMovieMotionHumanDefault,
  IAutoMovieMotionHumanReach,
  IAutoMovieVector3,
} from "@automovie/interface";

/** A measurement, the points it judged and the defaults it read. */
export interface IHumanReachMeasuredPoint {
  measured: IAutoMovieMotionHumanReach.IMeasured;
  /** The limb's root joint (the shoulder or the hip), world metres. */
  root: IAutoMovieVector3;
  /**
   * The point judged against the reach, world metres: the end joint an
   * aligned goal lays, or the measured point.
   */
  end: IAutoMovieVector3;
  uses: readonly IAutoMovieMotionHumanDefault.IUse[];
}
