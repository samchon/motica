import type { IAutoMovieDrivenCurve } from "../core/IAutoMovieDrivenCurve";
import type { AutoMovieSkinJoint } from "../skeleton/AutoMovieSkinJoint";

/**
 * One pose-angle factor multiplied into a multi-axis morph target driver.
 *
 * Combines with the primary driver axis (MetaHuman / pose-space deformation
 * combination corrective pattern) so a corrective activates only when every
 * participating joint axis enters its supported region.
 */
export interface IAutoMovieMorphTargetDriverFactor {
  /** Humanoid bone or skeleton helper whose clinical angle supplies this factor. */
  bone: AutoMovieSkinJoint;

  /** Clinical axis read from that bone's joint pose, in degrees. */
  axis: "flexion" | "abduction" | "twist";

  /** Piecewise-linear map from the angle in degrees to a scalar multiplier. */
  curve: IAutoMovieDrivenCurve;
}
