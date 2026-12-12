import type { IAutoMoviePlaybackEntry } from "@automovie/interface";

/** A played entry and the film frames it occupies. */
export interface IEntryFrameSpan {
  /** The played entry. */
  entry: IAutoMoviePlaybackEntry;

  /** The entry's first frame. */
  first: number;

  /** The frame after the entry's last, at most the film's frame count. */
  end: number;
}
