import type { IHumanFaceUnitsPool } from "./IHumanFaceUnitsPool";

/**
 * A uniform grid over the HM08 surface samples that admit one binding class,
 * each cell's samples listed contiguously.
 */
export interface IHumanFaceUnitsGrid {
  /** The grid's lowest corner, metres. */
  lo: number[];

  /** Cells along each axis. */
  dims: number[];

  /** Each cell's first entry in `items`, then the total. */
  starts: Int32Array;

  /** The samples, cell by cell. */
  items: Int32Array;

  /**
   * By cell, inside the grid or past its edge, the samples any point in the
   * cell may count among its 33 closest, gathered on the first point that
   * needs them; `null` when no target moves any of them.
   */
  pools: Map<number, IHumanFaceUnitsPool | null>;
}
