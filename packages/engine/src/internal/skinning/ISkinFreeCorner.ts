/** Differential of a triangle with a single free vertex. */
export interface ISkinFreeCorner {
  /** The sole vertex the solve may translate. */
  vertex: number;

  /** Unit material direction perpendicular to the fixed edge. */
  x: number;
  y: number;

  /** Length of the free corner's barycentric gradient. */
  length: number;
}
