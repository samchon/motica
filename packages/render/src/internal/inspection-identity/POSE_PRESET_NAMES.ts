import { POSE_PRESETS } from "./POSE_PRESETS";

/**
 * The pose preset names, for membership checks.
 */
export const POSE_PRESET_NAMES: ReadonlySet<string> = new Set(
  Object.keys(POSE_PRESETS),
);
