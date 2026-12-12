import type { IAutoMovieDrivenCurve } from "../core/IAutoMovieDrivenCurve";
import type { AutoMovieSkinJoint } from "../skeleton/AutoMovieSkinJoint";
import type { IAutoMovieMorphTargetDriverFactor } from "./IAutoMovieMorphTargetDriverFactor";

/**
 * Makes a morph target's weight follow one or more clinical joint angles, so a
 * shape a bent or turned joint needs, such as a corrective, appears wherever
 * the pose is applied.
 *
 * The engine reads the pose's angle for `bone` on `axis` in degrees, from the
 * pose's joints for a humanoid bone or its helpers for a skeleton helper; a
 * joint the pose does not list, or a `null` axis, reads zero, and a joint
 * listed twice reads its last entry. The weight is `curve` at that angle multiplied by every
 * factor in `factors` (when supplied): each curve is piecewise linear, holding
 * the first and last outputs outside its points, unclamped, so an output
 * outside `[0, 1]` under- or over-drives the target.
 */
export interface IAutoMovieMorphTargetDriver {
  /** Humanoid bone or skeleton helper whose joint angle drives the weight. */
  bone: AutoMovieSkinJoint;

  /** Clinical axis read from that bone's joint pose, in degrees. */
  axis: "flexion" | "abduction" | "twist";

  /** Map from the angle in degrees to the target weight. */
  curve: IAutoMovieDrivenCurve;

  /**
   * Optional additional joint-angle factors multiplied with `curve(angle)` for
   * compound-pose correctives (such as shoulder elevation combined with twist).
   */
  factors?: IAutoMovieMorphTargetDriverFactor[];
}
