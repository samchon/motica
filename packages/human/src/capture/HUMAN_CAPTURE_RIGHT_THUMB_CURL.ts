import type { IAutoMovieJointPose } from "@automovie/interface";

/** The right thumb opposed across the palm, in clinical degrees. */
export const HUMAN_CAPTURE_RIGHT_THUMB_CURL: readonly IAutoMovieJointPose[] = [
  {
    bone: "rightThumbMetacarpal",
    flexion: 45,
    abduction: 15,
    twist: 15,
  },
  { bone: "rightThumbProximal", flexion: 60, abduction: null, twist: null },
  { bone: "rightThumbDistal", flexion: 70, abduction: null, twist: null },
];
