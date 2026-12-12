import type { IHumanMouthTongueOutline } from "./IHumanMouthTongueOutline";

/**
 * The tongue at rest as sections in planes square to its length, read at
 * shares of the length from the back (0) to the tip (1). Heights are shares of
 * the rest's floor-to-dorsum height above its floor; widths are shares of its
 * half width over the molars. Each quarter's fullness is its conic shoulder
 * (`IAutoMovieConstructionFullness`, `sqrt(2) - 1` the ellipse).
 */
export interface IHumanMouthTongueLaw {
  /** Length shares, increasing, strictly inside `(0, 1)`. */
  readonly shares: readonly number[];

  /** The dorsum at the midline, which gives each section's top. */
  readonly outline: IHumanMouthTongueOutline;

  /** Underside at the midline. */
  readonly bottom: readonly number[];

  /** Level where the section is widest. */
  readonly centre: readonly number[];

  /** Half width at the widest level. */
  readonly width: readonly number[];

  /** Conic shoulder of the two upper quarters. */
  readonly shoulderUp: readonly number[];

  /** Conic shoulder of the two lower quarters. */
  readonly shoulderDown: readonly number[];

  /** Level of the tip's point at the length's end. */
  readonly tip: number;

  /**
   * Gap between the margins and the lower arch's lingual curve, mm: the
   * margins stand this far inside the crowns beside them.
   */
  readonly clearance: number;
}
