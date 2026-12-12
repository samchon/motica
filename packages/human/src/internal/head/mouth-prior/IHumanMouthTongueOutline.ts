/**
 * The resting tongue's midsagittal outline after Birkholz 2013, Figure 7.
 *
 * Here the body's circle extends to an ellipse. A quadratic Bézier blade
 * joins the ellipse to the tip circle at the two points of tangency from
 * its central control point. Places along are shares of the tongue's length from its root;
 * places up are shares of its floor-to-dorsum height over its floor. The tip
 * circle's front is the tongue law's tip point (`IHumanMouthTongueLaw.tip`)
 * at the length's end, and its radius is a share of the length, so it stays
 * a circle on any tongue.
 */
export interface IHumanMouthTongueOutline {
  /** The tongue body's ellipse: centre along, centre up, radius along, radius up. */
  readonly body: readonly [number, number, number, number];

  /** The blade's Bézier control point: along, up. */
  readonly blade: readonly [number, number];

  /** The tip circle's radius, a share of the length. */
  readonly tip: number;
}
