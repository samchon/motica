import type { IAutoMovieMotionHumanPropReader } from "@automovie/interface";

/**
 * A support's world frame at a film second.
 */
export type HumanMountOffSupportsRead = ReturnType<
  NonNullable<IAutoMovieMotionHumanPropReader["prepareSite"]>
>;
