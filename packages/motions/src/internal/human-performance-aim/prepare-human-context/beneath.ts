import type {
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanSegment,
  IAutoMovieMotionHumanPreparedTrack,
} from "@automovie/interface";

import type { IHumanRetiming } from "../../action-admission/IHumanRetiming";
import { retimeHumanTrack } from "../../prepared-motion-travel/retimeHumanTrack";

/**
 * The carrier's motion on the overlay's own seconds.
 */
export function beneath(
  carrier: IAutoMovieMotionHumanSegment,
  start: number,
): IAutoMovieMotionHumanPreparedPart {
  const retiming: IHumanRetiming = {
    offset: carrier.offset - start,
    scale: 1,
    sourceEnd: carrier.motion.end,
    targetEnd: carrier.motion.end,
  };
  return {
    ...carrier.motion,
    tracks: carrier.motion.tracks.map(
      (track: IAutoMovieMotionHumanPreparedTrack): IAutoMovieMotionHumanPreparedTrack =>
        retimeHumanTrack(track, retiming),
    ),
  };
}
