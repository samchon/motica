import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

/**
 * The placement reader and film start a rope line uses.
 */
export type IRead = Pick<
  IAutoMovieMotionHumanActionContext,
  "prop" | "offset" | "subject" | "handover"
>;
