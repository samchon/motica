import type {
  IAutoMovieMotionFrameSample,
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieVector3,
} from "@automovie/interface";

/** The authored body at one second of the warp. */
export interface IPrepareHumanWarpEffectorSample {
  posture: IAutoMovieMotionHumanPosture;
  frame: IAutoMovieMotionFrameSample | undefined;
  pose: IAutoMoviePose;
  bones: IAutoMovieResolvedBones;
  point: IAutoMovieVector3;
}
