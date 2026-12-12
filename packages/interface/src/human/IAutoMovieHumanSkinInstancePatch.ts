import type { IAutoMovieTransform } from "../geometry/IAutoMovieTransform";
import type { IAutoMovieHelperPose } from "../pose/IAutoMovieHelperPose";
import type { IAutoMovieJointPose } from "../pose/IAutoMovieJointPose";

/** Partial mutable update applied atomically to one realistic Human instance. */
export interface IAutoMovieHumanSkinInstancePatch {
  /** Optional root transform replacement; `null` resets root to identity. */
  root?: IAutoMovieTransform | null;

  /** Optional sparse joint overrides merged onto the current pose. */
  joints?: readonly IAutoMovieJointPose[];

  /** Optional sparse helper overrides merged onto the current pose. */
  helpers?: readonly IAutoMovieHelperPose[];

  /**
   * Optional weights keyed by ARKit channel or undriven body target name.
   * Other names and nonfinite weights are refused atomically. A channel can
   * move both its bound joints and its matching shapes. Bone gaze consumes
   * its eye channels before shapes are evaluated. A silent viseme leaves the
   * active expression intact.
   */
  expressionWeights?: Readonly<Record<string, number>>;

  /** Optional chest compression override, metres. */
  compression?: number;
}
