import type {
  IAutoMovieClip,
  IAutoMovieSampledChannel,
} from "@automovie/interface";

import type { IPreparedTrack } from "./IPreparedTrack";
import type { IPreparedTracks } from "./IPreparedTracks";
import type { ISampleClip } from "./ISampleClip";
import { prepareTracks } from "./prepareTracks";
import { sampleTrack } from "./sampleTrack";

/**
 * Prepare every admitted track on the native playback clock.
 *
 * Repeat seams select the opening state. STEP changes at exact keys. LINEAR
 * uses quaternion slerp where declared. Cubic Hermite scales tangents by segment
 * duration and normalizes interpolated rotations. Before/after-key endpoints
 * copy authored values verbatim.
 *
 * Negative times clamp to zero or wrap for a looping clip. A zero duration
 * reads at zero. Finite linear endpoints remain sampleable when their
 * difference overflows. Malformed durations or tracks and duplicate channel
 * keys throw at preparation.
 *
 * Each sample searches each distinct key-time array once.
 */
export function prepareSampleClip(clip: IAutoMovieClip, path?: string): ISampleClip {
  const tracks: IPreparedTracks = prepareTracks(clip, path);
  return {
    keys: tracks.keys,
    sample: (t: number): IAutoMovieSampledChannel[] => {
      const time: number = tracks.normalize(t);
      const segments: number[] = tracks.clocks.map(
        (segmentAt: (time: number) => number): number => segmentAt(time),
      );
      return tracks.tracks.map(
        (track: IPreparedTrack): IAutoMovieSampledChannel =>
          sampleTrack(track, time, segments),
      );
    },
  };
}
