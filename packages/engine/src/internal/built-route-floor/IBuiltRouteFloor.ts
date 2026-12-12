import type {
  AutoMovieRingPlacement,
  IAutoMovieSurface,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IBuiltRouteFloorCut } from "./IBuiltRouteFloorCut";
import type { IBuiltRouteFloorEdge } from "./IBuiltRouteFloorEdge";
import type { IBuiltRouteFloorGrid } from "./IBuiltRouteFloorGrid";

/**
 * One prepared walkable surface. Plan points are world XZ with `y = 0`.
 */
export interface IBuiltRouteFloor {
  space: string;
  surface: IAutoMovieSurface;
  radius: number;
  minimumClearance: number;
  canFitDisc: boolean;
  headroom: (point: IAutoMovieVector3) => boolean;

  /**
   * Where a plan point lies against the surface's outer ring, wound with the
   * free side to its left.
   */
  placeOuter: (x: number, z: number) => AutoMovieRingPlacement;

  /**
   * Holes, flights and then obstacles, wound with the free side to their
   * left.
   */
  cuts: IBuiltRouteFloorCut[];

  /**
   * The surface ground reader.
   */
  ground: (x: number, z: number) => number;

  /**
   * Every ring edge, directed with the free side to its left.
   */
  edges: IBuiltRouteFloorEdge[];

  /**
   * The edges by grid cell, for the clearance tests.
   */
  grid: IBuiltRouteFloorGrid;

  /**
   * Clear arc nodes in plan-coordinate order, exact duplicates removed.
   */
  corners: IAutoMovieVector3[];

  /**
   * Fixed corner-to-corner edges, prepared when the first route needs bends.
   */
  cornerDistances: readonly Float64Array[] | null;
}
