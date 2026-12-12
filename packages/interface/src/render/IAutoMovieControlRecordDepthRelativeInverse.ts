/**
 * Inverse depth stretched to the frame's own minimum and maximum over covered
 * pixels, near bright, black where no surface covers. The normalization the
 * MiDaS and Depth Anything annotators apply per frame.
 */
export interface IAutoMovieControlRecordDepthRelativeInverse {
  /** The pass. */
  pass: "depth";

  /** Per-frame inverse depth. */
  kind: "relative-inverse";

  /** The nearer a surface, the brighter its gray. */
  near: "bright";
}
