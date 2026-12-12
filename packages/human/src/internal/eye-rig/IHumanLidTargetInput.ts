import type {
  AutoMovieSkinJoint,
  IAutoMovieMeshMorphTarget,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
  IAutoMovieSkeleton,
} from "@automovie/interface";

import type { prepareHumanSkinTargetShape } from "../skin-rig/prepareHumanSkinTargetShape";
import type { IHumanLidRig } from "./IHumanLidRig";

/** The skin, gaze and helper inputs shared by all lid corrective poses. */
export interface IHumanLidTargetInput {
  rig: IHumanLidRig;
  positions: ArrayLike<number>;
  palette: readonly AutoMovieSkinJoint[];
  boneIndices: readonly number[];
  weights: readonly number[];
  method: "linear" | "dual-quaternion";
  head: IAutoMovieResolvedBone;
  eyes: readonly IAutoMovieResolvedBone[];
  resolve: (pose: IAutoMoviePose) => readonly IAutoMovieResolvedBone[];
  follow: (pose: IAutoMoviePose) => IAutoMoviePose;
  skeleton: IAutoMovieSkeleton;
  carried: readonly IAutoMovieMeshMorphTarget[];
  shape: ReturnType<typeof prepareHumanSkinTargetShape>;
}
