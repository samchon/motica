import type { AutoMovieSkinJoint } from "../skeleton/AutoMovieSkinJoint";
import type { IAutoMovieSkinRollHelper } from "./IAutoMovieSkinRollHelper";

/**
 * Per-vertex skeletal binding: which bones influence each vertex and by how
 * much. Drives mesh deformation when the skeleton poses.
 *
 * Both arrays are grouped in fours per vertex (glTF's four-influences
 * convention): vertex `i` is influenced by `boneIndices[4i .. 4i+3]` with
 * normalized `weights[4i .. 4i+3]`.
 *
 * Rig rest scale is ignored. A helper pose can stretch its own weighted
 * skin along its local axes about the helper origin. This stretch leaves
 * child joints in their rigid frames.
 */
export interface IAutoMovieMeshSkin {
  /**
   * The skeleton's humanoid bones and declared helpers, plus any roll
   * helpers this skin declares in `rollHelpers`.
   */
  joints: AutoMovieSkinJoint[];

  /**
   * Optional VRM 1.0 roll-constrained helper joints derived from humanoid bones
   * (such as upper-arm, forearm and thigh twist helpers).
   */
  rollHelpers?: IAutoMovieSkinRollHelper[];

  /** Per-vertex bone indices into `joints`, grouped in fours. */
  boneIndices: number[];

  /**
   * Finite per-vertex weights in `[0,1]`, grouped in fours. Admission accepts
   * an absolute sum error of at most `1e-6` from one; viewer construction then
   * normalizes its skin buffer.
   */
  weights: number[];

  /**
   * Reconstruct the driven surface before contact and expression deltas.
   * Omit to use the uncorrected joint blend.
   */
  strain?: IAutoMovieMeshSkin.IStrain;

  /**
   * How a vertex blends its joints' transforms; omission means `"linear"`.
   *
   * `"linear"` sums weighted joint matrices including each helper's stretch.
   * The sum need not be rigid, so a
   * strongly bent joint collapses and a twisted one pinches.
   * `"dual-quaternion"` first averages the stretched positions in the bind
   * frame, with rigid joints contributing the original position. It then
   * sums weighted unit dual quaternions aligned to the
   * hemisphere of the largest-weight joint, then normalizes one rigid transform
   * per vertex, which keeps volume but bulges slightly on a bent joint's
   * outside and flips once two influences differ by more than 180 degrees.
   *
   * `AutoMovieEngineSkinning.prepareSkinMesh` in `@automovie/engine` evaluates
   * the same formula the viewer's shader draws. A dual-quaternion skin needs a
   * uniform part scale; admission refuses a non-uniform one.
   */
  method?: "linear" | "dual-quaternion";
}

export namespace IAutoMovieMeshSkin {
  /** Material parameters for the posed surface's strain projection. */
  export interface IStrain {
    /**
     * Target upper bound on the principal stretch ratio, at least one.
     * Fixed anchors can prevent the surface from reaching the target.
     */
    maximum: number;

    /**
     * Screening lengths in metres, one per palette joint. The skin weights
     * blend squared lengths. Unblended vertices and vertices with a zero
     * blended length stay fixed.
     */
    radii: number[];
  }
}
