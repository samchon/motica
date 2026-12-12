import type { IAutoMovieVector3 } from "@automovie/interface";

/**
 * Prepare a support's motion from a second of the step: a reader of a point
 * moved by it to another second of the step; the ground keeps the point.
 */
export type PrepareMoved = (
  prop: string | undefined,
  begin: number,
) => (end: number, point: IAutoMovieVector3) => IAutoMovieVector3;
