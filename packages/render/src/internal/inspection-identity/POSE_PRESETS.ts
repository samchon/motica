import type { AutoMovieInspectionPosePreset } from "@automovie/interface";

/**
 * Every pose preset, keyed so the compiler refuses a list that misses one.
 */
export const POSE_PRESETS: Record<AutoMovieInspectionPosePreset, true> = {
  "coco18": true,
  "bone-segments": true,
};
