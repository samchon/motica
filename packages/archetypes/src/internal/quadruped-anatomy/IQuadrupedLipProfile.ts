/*
 * A coarse upper lip laid inside the head capsule at the muzzle and hinged at
 * its root, so it can curl up.
 *
 * The lip is a capsule whose axis runs parallel to the head's over its muzzle
 * end, offset dorsally so that its upper side is tangent to the head capsule's
 * upper side. At rest it lies wholly inside the head, so the closed-mouth
 * silhouette and every existing head contact are unchanged; turning it dorsally
 * about its root lifts its free end above the muzzle, the flehmen's lip curl
 * (EquiFACS AU10, upper lip raiser). The root's place along the head and the
 * lip's radius are authored coarse construction, not measured anatomy. Its
 * tissue is the head capsule's own, so it carries no mass of its own: a share
 * of zero under the head's source share.
 */
/** Authored lip construction as fractions of the head. */
export interface IQuadrupedLipProfile {
  /**
   * The lip capsule's radius over the head capsule's, in (0, 1).
   *
   * @exclusiveMinimum 0
   * @exclusiveMaximum 1
   */
  radius: number;

  /**
   * The root's distance from the poll along poll to nose over the head's
   * length, in [0, 1).
   *
   * @minimum 0
   * @exclusiveMaximum 1
   */
  root: number;
}
