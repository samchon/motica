import type {
  IAutoMoviePhysicalJoint,
  IAutoMoviePhysicalSegment,
  IAutoMovieSolvePhysicalArticulationTargets,
} from "@automovie/interface";

/**
 * Admitted articulation trees with unique names in the same candidate pose map.
 */
export interface IPhysicalTargetForestInput extends Omit<
  IAutoMovieSolvePhysicalArticulationTargets.IInput,
  "profile"
> {
  readonly segments: readonly Pick<IAutoMoviePhysicalSegment, "bone">[];
  readonly joints: readonly IAutoMoviePhysicalJoint[];
}
