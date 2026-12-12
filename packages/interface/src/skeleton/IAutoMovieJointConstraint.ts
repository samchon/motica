import type { IAutoMovieAngleRange } from "./IAutoMovieAngleRange";
import type { IAutoMovieFlexedCeiling } from "./IAutoMovieFlexedCeiling";
import type { IAutoMovieSwingTwistLimit } from "./IAutoMovieSwingTwistLimit";

/**
 * The anatomical range of motion of one joint, decomposed into three clinical
 * rotation axes.
 *
 * Per-axis intervals and an optional combined cap give the ROM validator
 * explicit numeric limits; they do not reconstruct an individual's anatomy,
 * collisions or dynamics.
 *
 * A joint constrains only its actual axes: a hinge (elbow, knee) sets `flexion`
 * and leaves `abduction` and `twist` `null`, which is stronger than an empty
 * range and distinct from unconstrained; a ball joint (shoulder, hip) sets all
 * three.
 *
 * Sign conventions (right-handed, clinical neutral 0°):
 *
 * - `flexion`: sagittal; positive flexion, negative extension (elbow `[0,
 * 150]`, knee `[0, 135]`, hip `[-30, 120]`). - `abduction`: frontal; positive
 * abduction, negative adduction (shoulder `[-50, 180]`). - `twist`: transverse;
 * positive external, negative internal rotation (shoulder `[-90, 90]`).
 *
 * The numeric tables live in `@automovie/engine`, sourced from goniometry
 * norms.
 *
 * Reference: clinical goniometry joint ROM norms (AAOS; Norkin & White,
 * Measurement of Joint Motion).
 */
export interface IAutoMovieJointConstraint {
  /**
   * Sagittal-plane range: flexion (+) and extension (−). `null` if the joint
   * does not flex or extend.
   */
  flexion: IAutoMovieAngleRange | null;

  /**
   * Frontal-plane range: abduction (+) and adduction (−). `null` for a hinge
   * that does not abduct.
   */
  abduction: IAutoMovieAngleRange | null;

  /**
   * Optional rise of the abduction ceiling with flexion, for a joint that
   * abducts further flexed (a hip). When absent or `null`, the `abduction`
   * interval holds as given. Applies only to the three-angle gate, not
   * `swingTwist`.
   */
  abductionFlexed?: IAutoMovieFlexedCeiling | null;

  /**
   * Transverse-plane range: external (+) and internal (−) axial rotation.
   * `null` if the joint does not twist.
   */
  twist: IAutoMovieAngleRange | null;

  /**
   * Optional rise of the external-rotation ceiling, the `twist` interval's
   * `max`, with flexion, for a joint that rotates further outward flexed (a
   * hip). When absent or `null`, the `twist` interval holds as given. Applies
   * only to the three-angle gate, not `swingTwist`.
   */
  twistFlexed?: IAutoMovieFlexedCeiling | null;

  /**
   * Optional finite combined flexion and abduction cap in degrees, above zero,
   * applied with the separate intervals; `null` applies no cap.
   *
   * `swingConeAngle` evaluates `2*acos(cos(flexion/2)*cos(abduction/2))`. A
   * declared quaternion-derived metric, not proof of reachable anatomy. The
   * formula stays within 0 to 360 degrees, and at most 180 when both magnitudes
   * are at most 180.
   *
   * @exclusiveMinimum 0
   */
  swingDeg?: number | null;

  /**
   * Ball-joint gate by swing and twist instead of three separate angles, for a
   * shoulder or hip.
   *
   * The limb's long axis must reach a direction within the `flexion`,
   * `abduction` and `swingDeg` ranges whatever the twist, and its turn about
   * that axis, measured by swing-twist decomposition from the rest pose, must
   * lie in this `twist` interval. Null or omission keeps the three-angle gate.
   * The decomposition is singular only at the rest direction's antipode, which
   * `reach` keeps outside the range.
   */
  swingTwist?: IAutoMovieSwingTwistLimit | null;
}
