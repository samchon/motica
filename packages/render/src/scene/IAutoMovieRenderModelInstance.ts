import type {
  AutoMovieHumanoidBone,
  IAutoMoviePose,
} from "@automovie/interface";

import type { IAutoMovieRenderModelObject } from "./IAutoMovieRenderModelObject";

/**
 * One independent runtime instance instantiated from an immutable
 * {@link IAutoMovieRenderPreparedModel}.
 *
 * Shares immutable geometries, UVs, bind attributes, morph target deltas and
 * base materials across sibling instances while owning its own bone hierarchy,
 * GPU skeleton bone texture, morph influences and posed meshes.
 */
export interface IAutoMovieRenderModelInstance {
  /** Built scene object, bones, parts and roll helpers for this instance. */
  readonly model: IAutoMovieRenderModelObject;

  /** Whether this instance has been disposed. */
  readonly disposed: boolean;

  /**
   * Apply a pose directly onto this instance's bones, roll helpers and driven
   * morph targets without regenerating geometry or rebinding.
   *
   * @param onContact Optional measurement of each part's dynamic projection
   *   and sparse upload preparation. Zero regions means the bounds gate skipped
   *   skinning, while zero vertices means no shift was needed.
   */
  applyPose(
    pose: IAutoMoviePose,
    onContact?: (
      milliseconds: number,
      regions: number,
      vertices: number,
    ) => void,
  ): AutoMovieHumanoidBone[];

  /**
   * Retire only this instance's owned GPU resources (skeletons, bone textures
   * and per-instance shadow materials) without disturbing shared immutable
   * geometries or base materials owned by the prepared template.
   */
  dispose(): void;
}
