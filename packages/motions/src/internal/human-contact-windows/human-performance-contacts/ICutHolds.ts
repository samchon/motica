import type { IAutoMovieMotionHumanSegment } from "@automovie/interface";

export interface ICutHolds {
  active: readonly IAutoMovieMotionHumanSegment.IHeld[];
  apply: () => void;
}
