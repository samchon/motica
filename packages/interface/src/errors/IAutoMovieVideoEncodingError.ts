import type { IAutoMovieErrorBase } from "./IAutoMovieErrorBase";
import type { IAutoMovieConstraintError } from "./IAutoMovieConstraintError";

/** A video input, host operation or delivery was refused. */
export type IAutoMovieVideoEncodingError = IAutoMovieErrorBase<
  "video-encoding",
  | "clock"
  | "frame-rate"
  | "raster"
  | "audio"
  | "controls"
  | "preview-range"
  | "draw"
  | "encode"
  | "delivery"
  | "cleanup"
> & {
  /** The original authored sound finding when it prevented video delivery. */
  readonly source?: IAutoMovieConstraintError;
};
