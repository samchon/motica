import type { AutoMovieInspectionDepthPreset } from "@automovie/interface";

/**
 * Every depth preset, keyed so the compiler refuses a list that misses one.
 */
export const DEPTH_PRESETS: Record<AutoMovieInspectionDepthPreset, true> = {
  linear: true,
  relative: true,
};
