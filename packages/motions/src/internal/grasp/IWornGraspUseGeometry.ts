import type {
  IAutoMovieMotionHumanGrasp,
  IAutoMovieMotionHumanHand,
} from "@automovie/interface";

/** A wear socket bound to the entry body before testing candidate wrists. */
export interface IWornGraspUseGeometry {
  type: "worn";
  key: (wrist: IAutoMovieMotionHumanHand.IWrist) => IAutoMovieMotionHumanGrasp.IKey;
}
