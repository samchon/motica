import type { IAutoMovieVector3 } from "@automovie/interface";

/** The point and working radius of a held tool. */
export interface IHumanToolWork {
  /**
   * The working point at a contact, world metres: for a stir, the circle's
   * point nearest the performer.
   */
  on: IAutoMovieVector3;

  /** Outward unit normal of an explicitly oriented work surface, in world axes. */
  normal?: IAutoMovieVector3;

  /**
   * A stir's circle radius, metres; 0 for the other kinds.
   */
  radius: number;
}
