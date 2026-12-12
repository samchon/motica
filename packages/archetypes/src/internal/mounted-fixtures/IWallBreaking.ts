import type { AutoMovieArchetypeWall } from "../../architecture/AutoMovieArchetypeWall";

/** A breaking wall's admitted breach and its fracture calibration. */
export interface IWallBreaking {
  /** The breach, inside the wall's face. */
  breach: Readonly<AutoMovieArchetypeWall.IBreach>;

  /**
   * The finite positive fracture calibration, joules.
   *
   * @exclusiveMinimum 0
   */
  fracture: number;
}
