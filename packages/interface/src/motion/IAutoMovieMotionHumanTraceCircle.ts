import type { IAutoMovieMotionHumanTrace } from "./IAutoMovieMotionHumanTrace";

/** A circle in the frame's XZ plane, about its origin. */
export interface IAutoMovieMotionHumanTraceCircle {
  /** The variant's tag: `circle`. */
  type: "circle";
  /**
   * The radius, metres, or half a site's aperture read at the path's start
   * (a pot's rim).
   */
  radius: number | IAutoMovieMotionHumanTrace.IRadius;
  /**
   * Where the circle starts: the point nearest the performer, or an angle in
   * degrees from the frame's +X toward +Z; `near` when absent.
   */
  start?: "near" | number;
  /**
   * How many times the circle is gone round, a whole number of at least 1
   * (circles wiped on a table, a pot stirred); once when absent.
   *
   * @minimum 1
   * @multipleOf 1
   */
  turns?: number;
}
