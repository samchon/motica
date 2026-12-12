import type {
  AutoMovieGuidePass,
  AutoMovieInspectionDepthPreset,
  AutoMovieInspectionPosePreset,
} from "@automovie/interface";

/** The `props` argument of `createControlChannelWriter`. */
export interface IControlChannelWriterProps {
  /**
   * Admitted control passes, in request order.
   */
  passes: readonly Exclude<AutoMovieGuidePass, "beauty">[];

  /**
   * Folder the frame files are written into.
   */
  frameDir: string;

  /**
   * Store one file whole.
   */
  write: (path: string, data: Uint8Array) => Promise<void>;

  /**
   * The depth pass's normalization the channels were drawn with.
   */
  depth?: AutoMovieInspectionDepthPreset;

  /**
   * What the pose pass drew.
   */
  pose?: AutoMovieInspectionPosePreset;
}
