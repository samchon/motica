import type { IAutoMovieMotionHumanContactWindow } from "@automovie/interface";

/** The result of `arrival`. */
export interface IHumanMaterialContactArrivalResult<Sample = IAutoMovieMotionHumanContactWindow.IMaterial> {
  time: number;
  material: Sample;
}
