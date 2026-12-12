import type {
  AutoMovieHumanoidBone,
  IAutoMovieJointAxes,
  IAutoMoviePose,
  IAutoMovieResolvedBone,
} from "@automovie/interface";

import type { IAutoMovieRenderModelInstance } from "../../scene/IAutoMovieRenderModelInstance";

/** Bind one shared mesh projector to the axes of a pose reader. */
export interface IContactBinding {
  (
    axes: Partial<Record<AutoMovieHumanoidBone, IAutoMovieJointAxes>>,
  ): (
    pose: IAutoMoviePose,
    resolved: readonly IAutoMovieResolvedBone[],
    onContact?: Parameters<IAutoMovieRenderModelInstance["applyPose"]>[1],
  ) => void;
}
