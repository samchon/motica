import type {
  IAutoMovieMotionHumanActionContext,
  IAutoMovieMotionHumanPreparedPart,
  IAutoMovieMotionHumanPreparedTrack,
} from "@automovie/interface";

import { prepareHumanBeneathObservation } from "../../reference-frames/prepareHumanBeneathObservation";

/** Read the outgoing support pose at the closing handle key. */
export function preparePushUnderlay(
  context: IAutoMovieMotionHumanActionContext,
  end: number,
): ReturnType<typeof prepareHumanBeneathObservation> {
  return prepareHumanBeneathObservation({
    ...context,
    // Match the placed action's terminal hold. Only this fitting reader sees
    // the ending tracks at the exact boundary; their curves keep their keys.
    beneath: (context.beneath ?? []).map(
      (
        part: IAutoMovieMotionHumanPreparedPart,
      ): IAutoMovieMotionHumanPreparedPart => ({
        ...part,
        tracks: part.tracks.flatMap(
          (
            track: IAutoMovieMotionHumanPreparedTrack,
          ): IAutoMovieMotionHumanPreparedTrack[] =>
            track.start >= end
              ? []
              : [track.end === end ? { ...track, end: Infinity } : track],
        ),
      }),
    ),
  });
}
