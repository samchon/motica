import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";

/**
 * Help a partner into a coat. The dresser stands behind the partner, carries
 * the held open-front jacket up to the partner's collar and holds it there,
 * open, while the partner's arms go back into its sleeves; then the dresser
 * lets go and the jacket is worn on the partner's chest.
 */
export interface IAutoMovieMotionHumanCoatPartner {
  /**
   * The held open-front jacket's scene subject, with `wear` and sleeve
   * openings.
   */
  prop: string;

  /** The performer helped into the coat. */
  partner: string;

  /**
   * The hand already holding the jacket. When absent, use the right hand if it
   * holds the jacket and the left otherwise.
   */
  hand?: AutoMovieHumanSide;

  /**
   * Positive seconds for the partner to thread both sleeves at the collar. The
   * law adds 0.28 s for settling before the jacket is released.
   *
   * @exclusiveMinimum 0
   */
  hold: number;
}
