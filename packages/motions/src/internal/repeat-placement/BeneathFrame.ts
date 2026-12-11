import type {
  IAutoMovieMotionHumanPosture,
} from "@automovie/interface";

import type { HumanFrameAtResult } from "../reference-frames/HumanFrameAtResult";

/**
 * A frame at a second on the posture so far there.
 */
export type BeneathFrame = (
  posture: IAutoMovieMotionHumanPosture,
  t: number,
) => ReturnType<HumanFrameAtResult>;
