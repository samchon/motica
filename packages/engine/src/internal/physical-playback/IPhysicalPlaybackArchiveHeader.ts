import type { IAutoMoviePhysicalPlayback } from "@automovie/interface";

/** JSON representation stored before the binary pose records. */
export interface IPhysicalPlaybackArchiveHeader
  extends Omit<IAutoMoviePhysicalPlayback.IHeader, "segments"> {
  /** Each record names the body followed by its bone. */
  segments: string[][];
}
