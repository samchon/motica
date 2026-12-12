import type { AutoMovieInspectionPosePreset } from "@automovie/interface";

import { POSE_PRESET_NAMES } from "./POSE_PRESET_NAMES";

/**
 * Whether a text names a pose preset, narrowing it to the preset it names.
 */
export function isPosePreset(
  text: string,
): text is AutoMovieInspectionPosePreset {
  return POSE_PRESET_NAMES.has(text);
}
