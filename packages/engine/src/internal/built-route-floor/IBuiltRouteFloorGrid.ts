/**
 * A uniform grid of square cells over the floor's edges.
 */
export interface IBuiltRouteFloorGrid {
  /**
   * The low corner of cell (0, 0), plan metres.
   */
  x: number;
  z: number;

  /**
   * Cell side, metres.
   */
  size: number;
  columns: number;
  rows: number;

  /** Half the shorter side of the plan bounds of all floor edges. */
  maximumDiscRadius: number;

  /**
   * Distance every cell reach is widened by, so a rounding error in the
   * cell arithmetic only ever adds cells.
   */
  margin: number;

  /**
   * Edge indices passing near each cell, row-major.
   */
  cells: number[][];

  /**
   * Per edge, the last test that read it, so a test reads each edge once.
   */
  marks: Uint32Array;
  stamp: number;
}
