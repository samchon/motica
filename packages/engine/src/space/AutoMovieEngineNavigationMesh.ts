import type {
  IAutoMovieConstraintError,
  IAutoMovieFootprint,
  IAutoMovieRouteAttempt,
  IAutoMovieNavigationRouteOffFloor,
  IAutoMovieNavigationRouteUnreachable,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareNavigationMesh } from "../internal/navigation-mesh/prepareNavigationMesh";

/** Prepare routes for one upright body on a horizontal navigation mesh. */
export namespace AutoMovieEngineNavigationMesh {
  /** An axis-aligned prism with a rectangular XZ footprint. */
  export interface IObstacle {
    /** Four consecutive world corners in either winding. Y is ignored. */
    footprint: readonly IAutoMovieVector3[];

    /** Lowest world Y in metres, unbounded when absent. */
    bottom?: number;

    /** Highest world Y in metres, unbounded when absent. */
    top?: number;
  }

  /** An authored crossing between two points of the mesh. */
  export interface ILink {
    /** The authored label returned for this crossing. */
    id: string;

    /** Departure point in world metres on the mesh. */
    from: IAutoMovieVector3;

    /** Arrival point in world metres on the mesh. */
    to: IAutoMovieVector3;

    /**
     * Nonnegative cost in walking metres, or endpoint distance when absent.
     *
     * @minimum 0
     */
    cost?: number;

    /** Whether the arrival point can also serve as the departure. */
    both?: boolean;
  }

  /** One horizontal walking region and the body crossing it. */
  export interface IProps {
    /** An axis-aligned rectangular outer ring and rectangular holes in XZ. */
    area: IAutoMovieFootprint;

    /** Horizontal ground elevation in world metres, default 0. */
    ground?: number;

    /** Obstructions with ordered vertical bounds, empty when absent. */
    obstacles?: readonly IObstacle[];

    /** Authored crossings, empty when absent. */
    links?: readonly ILink[];

    /**
     * Radius of the body in metres, strictly positive.
     *
     * @exclusiveMinimum 0
     */
    radius: number;

    /**
     * Height of the body above ground in metres, strictly positive.
     *
     * @exclusiveMinimum 0
     */
    height: number;

    /**
     * Maximum walking incline in [0, 90] degrees, default 45.
     *
     * @minimum 0
     * @maximum 90
     */
    slope?: number;

    /** Maximum ascent per ordinary step in metres, default 0. */
    step?: number;
  }

  /** A minimum-cost route, with its physical length. */
  export interface IRoute {
    /** From departure to arrival, in world metres. */
    waypoints: IAutoMovieVector3[];

    /** Authored crossings in travel order. */
    links: IRouteLink[];

    /** Sum of segment lengths in metres, including authored crossings. */
    length: number;
  }

  /** The available route or origin, or null if no placement was admitted. */
  export type IRouteAttempt = IAutoMovieRouteAttempt<IRoute>;

  /** A complete route or its preview attempt with findings. */
  export type IRouteResult = IAutoMovieResult<
    IAutoMovieRouteAttempt.IComplete<IRoute>,
    IAutoMovieNavigationRouteOffFloor | IAutoMovieNavigationRouteUnreachable,
    IAutoMovieRouteAttempt.IFallback<IRoute>
  >;

  /** Prepared queries or the findings that prevent construction. */
  export type IPreparationResult = IAutoMovieResult<IPrepared, IAutoMovieConstraintError, null>;

  /** An authored crossing along one route segment. */
  export interface IRouteLink {
    /** Index of the waypoint the crossing starts at. */
    waypoint: number;

    /** Label supplied on the authored link. */
    link: string;
  }

  /** A fixed mesh and its world-space queries. */
  export interface IPrepared {
    /** Closed walkable rectangles in world metres. */
    polygons: readonly (readonly IAutoMovieVector3[])[];

    /** Nearest mesh point to a finite query within an inclusive 3D distance. */
    nearest: (
      point: IAutoMovieVector3,
      within: number,
    ) => IAutoMovieVector3 | null;

    /** Minimum-cost route in metres, or a reachable attempt with findings. */
    route: (
      from: IAutoMovieVector3,
      to: IAutoMovieVector3,
    ) => IRouteResult;

    /** Whether the complete segment lies on the walking mesh. */
    clear: (from: IAutoMovieVector3, to: IAutoMovieVector3) => boolean;
  }

  /**
   * Fix body clearance, mesh topology and authored crossings before querying.
   *
   * The body's XZ envelope is the axis-aligned square circumscribing its disc.
   * Its centre stays in the inset outer ring and outside the expanded holes
   * and occupied prisms. A prism at exact headroom permits passage beneath it.
   * Ordinary walking stays at one elevation. Links bypass the walking
   * clearance between their endpoints, so author their traversal separately.
   *
   * Connected X-monotone corridors without links use Recast/Detour's funnel
   * (9f4ce64458df, DetourNavMeshQuery.cpp). The square offset is the rectangular case of
   * Clipper2's DoMiter (Godot 7c97c297793ce, thirdparty/clipper2).
   * Lozano-Pérez and Wesley's visibility graph finds the shortest path across
   * more general layouts and authored links. Equal costs keep the first discovery.
   * The search expands fixed nodes in XZ corner order, then authored link
   * endpoint order, when their accumulated costs tie.
   *
   * @param props Finite world-space positions and body limits. An omitted
   *   obstacle height bound is unbounded.
   * @returns The queries, or collected findings on the body, rectangular
   *   footprint, obstacles and links. The horizontal mesh cannot represent
   *   walking slopes or steps between levels.
   */
  export function prepare(
    props: IProps,
  ): IPreparationResult {
    return prepareNavigationMesh(props);
  }
}
