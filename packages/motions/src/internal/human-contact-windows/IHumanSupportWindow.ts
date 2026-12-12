import type { IAutoMovieMotionHumanEntryState } from "@automovie/interface";

/**
 * A contact and the film interval it is open in.
 */
export interface IHumanSupportWindow {
  /** The film second at which it opens. */
  start: number;

  /** The film second at which it closes. */
  end: number;

  /** The contact. */
  contact: IAutoMovieMotionHumanEntryState.ISupport;
}
