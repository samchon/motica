import type {
  AutoMovieMotionHumanChannelClaim,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
} from "@automovie/interface";

import { HUMAN_CHANNEL_TURN } from "./HUMAN_CHANNEL_TURN";
import { humanTrackChannels } from "./humanTrackChannels";

/** Claim the spine alone when an overlay only writes its joints. */
export function humanOverlayChannels(
  motion: Pick<IAutoMovieMotionHumanPreparedPart, "tracks">,
): AutoMovieMotionHumanChannelClaim[] {
  return [...new Set(motion.tracks.flatMap(
    (track: IAutoMovieMotionHumanPreparedTrack): AutoMovieMotionHumanChannelClaim[] =>
      track.type === "joint" &&
      track.driven !== false &&
      HUMAN_CHANNEL_TURN.includes(track.bone)
        ? ["trunkTurn"]
        : humanTrackChannels(track),
  ))];
}
