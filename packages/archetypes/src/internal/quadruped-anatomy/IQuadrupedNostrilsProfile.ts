/*
 * Two coarse nostrils laid inside the head capsule's nose cap, one to each
 * side, so breathing can flare them.
 *
 * Each nostril is a sphere centred on the nose cap's lateral side, inset so
 * that it is internally tangent to the cap: at rest it lies wholly inside the
 * head and the closed silhouette and every head contact are unchanged; widening
 * its radius pushes it out of the muzzle, the flare. Its radius and how far it
 * sits back from the nose are authored coarse construction, not measured
 * anatomy, and it carries no mass of its own: a share of zero under the head's
 * source share.
 */
/** Authored nostril construction as fractions of the head. */
export interface IQuadrupedNostrilsProfile {
  /**
   * Each nostril's radius over the head capsule's, in (0, 1).
   *
   * @exclusiveMinimum 0
   * @exclusiveMaximum 1
   */
  radius: number;

  /**
   * How far back of the nose each sits, over the head capsule's radius, in
   * [0, 1).
   *
   * @minimum 0
   * @exclusiveMaximum 1
   */
  back: number;
}
