import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

/**
 * The placement and starting state of the operated prop.
 */
export type IContext = Pick<
  IAutoMovieMotionHumanActionContext,
  "prop" | "offset"
>;
