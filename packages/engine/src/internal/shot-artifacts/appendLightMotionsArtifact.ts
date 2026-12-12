import type {
  IAutoMovieClip,
  IAutoMovieConstraintViolation,
  IAutoMovieLightPointer,
  IAutoMovieTrack,
  IAutoMovieValidateUniqueBy,
} from "@automovie/interface";

import { parseAnimationLightPointer } from "../animation-channels/light-pointers/parseAnimationLightPointer";
import { validateClipArtifact } from "../motion-validation/validateClipArtifact";
import { validateUniqueIds } from "../production-validation/validateUniqueIds";
import { validateUniqueBy } from "../validation-diagnostics/validateUniqueBy";
import { appendLightValueBounds } from "./appendLightValueBounds";
import { lightClipChannelGate } from "./lightClipChannelGate";

/**
 * Append light-clip target, uniqueness and range findings for a shot.
 */
export function appendLightMotionsArtifact(
  lightMotions: readonly IAutoMovieClip[] | undefined,
  path: string,
  /*
   * The scene's light id → kind index, or `null` with no scene to check
   * against.
   */
  stagedLights: ReadonlyMap<string, unknown> | null,
  violations: IAutoMovieConstraintViolation[],
): void {
  if (lightMotions === undefined) return;
  validateUniqueIds(lightMotions, path, "light motion clip id", violations);
  const gate = lightClipChannelGate(stagedLights);
  const addressed: IAutoMovieValidateUniqueBy.IEntriesItem[] = [];
  lightMotions.forEach((clip: IAutoMovieClip, i: number): void => {
    const clipPath: string = `${path}[${i}]`;
    validateClipArtifact(clip, clipPath, violations, gate);
    clip.tracks.forEach((track: IAutoMovieTrack, j: number): void => {
      const trackPath: string = `${clipPath}.tracks[${j}]`;
      const target: IAutoMovieLightPointer | null =
        track.channel.kind === "pointer"
          ? parseAnimationLightPointer(track.channel.pointer)
          : null;
      if (target === null) return;
      addressed.push({
        id: `${target.light}/${target.property}`,
        path: `${trackPath}.channel`,
      });
      appendLightValueBounds(track, target.property, trackPath, violations);
    });
  });
  validateUniqueBy(addressed, "light motion channel", violations);
}
