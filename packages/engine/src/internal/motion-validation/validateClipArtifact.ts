import type {
  IAutoMovieClip,
  IAutoMovieConstraintViolation,
  IAutoMovieTrack,
} from "@automovie/interface";

import { validateRange } from "../validation-diagnostics/validateRange";
import { validateUniqueBy } from "../validation-diagnostics/validateUniqueBy";
import { pushViolation } from "../validation-shared/pushViolation";
import { clipChannelKey } from "./clipChannelKey";
import { clipTrackShapeFaults } from "./clipTrackShapeFaults";
import { validateHonorableChannel } from "./validateHonorableChannel";

/**
 * Admit clip duration, track uniqueness, channel addressing and shared
 * sampler track-shape faults.
 */
export function validateClipArtifact(
  clip: IAutoMovieClip,
  path: string,
  violations: IAutoMovieConstraintViolation[],
  channelGate = validateHonorableChannel,
): void {
  validateRange(
    clip.duration,
    `${path}.duration`,
    0,
    Infinity,
    "clip duration",
    violations,
    false,
  );
  validateUniqueBy(
    clip.tracks.map(
      (
        track: IAutoMovieTrack,
        index: number,
      ): { id: string; path: string } => ({
        id: clipChannelKey(track.channel),
        path: `${path}.tracks[${index}].channel`,
      }),
    ),
    "clip track channel",
    violations,
  );
  clip.tracks.forEach((track: IAutoMovieTrack, i: number): void => {
    const trackPath: string = `${path}.tracks[${i}]`;
    channelGate(track.channel, `${trackPath}.channel`, violations);
    for (const fault of clipTrackShapeFaults(track, clip.duration))
      pushViolation(
        violations,
        fault.kind,
        `${trackPath}.${fault.field}`,
        `track ${fault.message}`,
        fault.value,
      );
  });
}
