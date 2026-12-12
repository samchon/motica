import type { AutoMovieViseme } from "@automovie/interface";

import { HUMAN_SPOKEN_VISEMES } from "../../internal/skin-rig/HUMAN_SPOKEN_VISEMES";

/** Meta's order, including silence even when the neutral target is empty. */
export const HUMAN_CAPTURE_VISEMES: readonly AutoMovieViseme[] = [
  "sil",
  ...HUMAN_SPOKEN_VISEMES,
];
