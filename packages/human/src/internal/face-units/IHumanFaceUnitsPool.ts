/**
 * The HM08 surface samples any point in one grid cell may count among its 33
 * closest, ascending by distance from the cell's centre.
 */
export interface IHumanFaceUnitsPool {
  /** The cell's centre, metres. */
  centre: number[];

  /** The samples. */
  members: Int32Array;

  /** Each sample's distance from the centre, metres. */
  distances: Float64Array;

  /** Each sample's place, three per sample, metres. */
  places: Float64Array;
}
