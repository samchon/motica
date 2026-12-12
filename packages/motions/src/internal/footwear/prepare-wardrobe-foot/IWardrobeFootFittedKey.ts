import type {
  IAutoMovieMotionHumanPosture,
  IAutoMoviePose,
  IAutoMovieResolvedBones,
  IAutoMovieRigidTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

/** The target and accepted posture at one footwear passage key. */
export interface IWardrobeFootFittedKey {
  time: number;
  grip: IAutoMovieRigidTransform;
  bend: IAutoMovieVector3;
  aimed: IAutoMovieMotionHumanPosture;
  pose?: IAutoMoviePose;
  bones?: IAutoMovieResolvedBones;
  turn?: number;
}
