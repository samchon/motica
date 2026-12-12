import type {
  IAutoMovieGeometryError,
  IAutoMovieHumanParameters,
  IAutoMovieHumanPoseEvaluator,
  IAutoMovieHumanSkeleton,
  IAutoMovieResult,
} from "@automovie/interface";

import { humanSkeletonGenerate } from "../internal/kinematics/skeleton/humanSkeletonGenerate";
import { humanSkeletonPrepare } from "../internal/kinematics/skeleton/humanSkeletonPrepare";

/**
 * Lightweight Human forward kinematics in a +X forward, +Y up and +Z
 * anatomical-left frame. The bind supplies the rest bones a skin follows.
 * Clinical values start at anatomical neutral, and exported placement rotations
 * are relative to the bind.
 *
 * Both operations read their joint radii and neutral from the realized
 * continuous skin. That realization does not yet finish for a person's
 * parameters, so both currently refuse with "Stickman skeleton needs the
 * trunk chain", as 0.5.0 did; motion and display read
 * `AutoMovieHumanCanonicalBody` instead. Reopens when the skin realization
 * completes, or when the radii and neutral rings derive from the parameters
 * without it.
 */
export namespace AutoMovieHumanSkeleton {
  /**
   * Derive one lightweight Human skeleton and apply its supplied pose. Omitted
   * pose fields use anatomical neutral. Bounds are applied by default. Pass
   * false to evaluate the requested scalars directly. Returns bind bones, posed
   * placements and the changed clamp requests.
   */
  export function generate(
    params: IAutoMovieHumanParameters,
    clamp: boolean | undefined = undefined,
  ): IAutoMovieResult<IAutoMovieHumanSkeleton.IOutput, IAutoMovieGeometryError, null> {
    return humanSkeletonGenerate(params, clamp);
  }

  /**
   * Prepare a reusable pose evaluator for one fixed Human body. Uses the
   * supplied calibration or calibrates that body and returns metre placements.
   * Optional foot or neck surfaces are prepared only when requested. Full
   * snapshots copy mutable placements. Projected evaluation returns selected
   * bones and clamp records.
   */
  export function prepare(
    params: IAutoMovieHumanParameters,
    options: IAutoMovieHumanSkeleton.IPrepareOptions | undefined = undefined,
  ): IAutoMovieResult<IAutoMovieHumanPoseEvaluator, IAutoMovieGeometryError, null> {
    return humanSkeletonPrepare(params, options);
  }
}
