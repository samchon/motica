import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

/**
 * A fixed body and its articulated support snapshot at the action's start.
 */
export type Context = Pick<
  IAutoMovieMotionHumanActionContext,
  "body" | "prop" | "offset" | "notice"
>;
