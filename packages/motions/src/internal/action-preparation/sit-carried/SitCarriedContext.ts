import type { IAutoMovieMotionHumanActionContext } from "@automovie/interface";

/**
 * The context of the seat's carrier and film clock.
 */
export type SitCarriedContext = Pick<
  IAutoMovieMotionHumanActionContext,
  "prop" | "offset" | "notice"
>;
