/*
 * A coarse mandible laid inside the head capsule and hinged at an authored
 * temporomandibular point.
 *
 * The jaw is a capsule whose axis runs parallel to the head's, offset ventrally
 * so that its underside is tangent to the head capsule's underside. At rest it
 * lies wholly inside the head, so the closed-mouth silhouette and every
 * existing head contact are unchanged; opening it about its hinge drops the
 * chin below the head. The hinge's place along the head and the jaw's radius
 * are authored coarse construction, not measured mandible anatomy. The jaw is
 * tissue already inside the head capsule's volume, so it carries no mass of its
 * own: a share of zero under the head's source share.
 */
/** Authored jaw construction as fractions of the head. */
export interface IQuadrupedJawProfile {
  /**
   * The jaw capsule's radius over the head capsule's, in (0, 1).
   *
   * @exclusiveMinimum 0
   * @exclusiveMaximum 1
   */
  radius: number;

  /**
   * The hinge's distance from the poll along poll to nose over the head's
   * length, in [0, 1).
   *
   * @minimum 0
   * @exclusiveMaximum 1
   */
  hinge: number;
}
