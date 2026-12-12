import { DEPTH_PRESETS } from "./DEPTH_PRESETS";

/**
 * The depth preset names, for membership checks.
 */
export const DEPTH_PRESET_NAMES: ReadonlySet<string> = new Set(
  Object.keys(DEPTH_PRESETS),
);
