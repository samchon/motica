import type { IAutoMovieMotionHumanSegment } from "@automovie/interface";

export interface IHoldAdmission {
  cut?: (() => void) | undefined;
  place: (placed: IAutoMovieMotionHumanSegment) => void;
}
