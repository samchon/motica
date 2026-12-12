import type { IAutoMovieMotionTakeAnchor } from "@automovie/interface";

/** The `selection` argument of `resolveMotionTakeAnchor`. */
export interface IMotionTakeAnchorSelection {
  /**
   * Seconds on the edited output clock within `[0, runtime]`.
   */
  outputSeconds: number;

  /**
   * Zero-based sequence entry that must own the instant. Required inside a
   * transition overlap to choose the outgoing or incoming occurrence;
   * elsewhere it must match the selected entry.
   */
  entry?: number;

  /**
   * Outgoing (`before`) or incoming (`after`) side, default `after`. `before`
   * needs a hard cut or the sequence end; `after` is refused at the sequence
   * end.
   */
  side?: IAutoMovieMotionTakeAnchor["side"];
}
