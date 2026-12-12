import type { AutoMovieVector2Tuple } from "@automovie/interface";

/** One indexed point in the universal cover of a periodic chart. */
export interface ISolidMeshConstraintsCut {
  /** Original shared vertex identity. */
  id: number;

  /**
   * Integer period added to that vertex's stored phase.
   *
   * @multipleOf 1
   */
  turn: number;

  /** Lifted coordinates, for predicates and ordering only. */
  point: Readonly<AutoMovieVector2Tuple>;
}
