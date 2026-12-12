import type { IAutoMoviePreparePlaybackTimeline } from "@automovie/interface";

/** The established cut entries before playback becomes indeterminate. */
export interface ICheckedPlaybackPrefix extends IAutoMoviePreparePlaybackTimeline.IResult {
  /** Exclusive output time for confirmed cues, or null when all entries are established. */
  cueEnd: number | null;
}
