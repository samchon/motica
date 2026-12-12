import type { IAutoMovieMotionHumanSegment } from "@automovie/interface";

/**
 * What a cut reads of the action it leaves.
 */
export type IPrevious = Pick<
  IAutoMovieMotionHumanSegment,
  "name" | "offset" | "end" | "motion" | "attempted"
>;
