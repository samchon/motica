import type { AutoMovieVector3Tuple } from "@automovie/interface";

/** A crown's frame and its held sections from the neck to its law's last share. */
export interface IHumanToothCrownSections {
  /** The crown's axis from the neck toward the edge, unit. */
  axis: AutoMovieVector3Tuple;

  /** The chart's mesiodistal axis, `axis x labial`, unit. */
  u: AutoMovieVector3Tuple;

  /** The chart's labial axis, square to the crown's axis, unit. */
  v: AutoMovieVector3Tuple;

  /** The crown law's quarter shoulder share. */
  shoulder: number;

  /**
   * Held sections `(height above the neck, half width, labial reach, lingual
   * reach)`, mm, the neck's first.
   */
  held: [number, number, number, number][];
}
