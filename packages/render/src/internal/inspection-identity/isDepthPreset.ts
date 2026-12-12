import type { AutoMovieInspectionDepthPreset } from "@automovie/interface";

import { DEPTH_PRESET_NAMES } from "./DEPTH_PRESET_NAMES";

/**
 * Whether a text names a depth preset, narrowing it to the preset it names.
 */
export function isDepthPreset(
  text: string,
): text is AutoMovieInspectionDepthPreset {
  return DEPTH_PRESET_NAMES.has(text);
}
