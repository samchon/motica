import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { IAutoMovieResult } from "../errors/IAutoMovieResult";
import type { IAutoMovieRouteAttempt } from "../validation/IAutoMovieRouteAttempt";
import type { IAutoMovieBuiltRouteClosedConnector } from "./IAutoMovieBuiltRouteClosedConnector";
import type { IAutoMovieBuiltRouteConnectorLeg } from "./IAutoMovieBuiltRouteConnectorLeg";
import type { IAutoMovieBuiltRouteCramped } from "../errors/IAutoMovieBuiltRouteCramped";
import type { IAutoMovieBuiltRouteCrampedLanding } from "./IAutoMovieBuiltRouteCrampedLanding";
import type { IAutoMovieBuiltRouteDimensionError } from "../errors/IAutoMovieBuiltRouteDimensionError";
import type { IAutoMovieBuiltRouteFloorLeg } from "./IAutoMovieBuiltRouteFloorLeg";
import type { IAutoMovieBuiltRouteFloorSplit } from "./IAutoMovieBuiltRouteFloorSplit";
import type { IAutoMovieBuiltRouteLandingOffFloor } from "./IAutoMovieBuiltRouteLandingOffFloor";
import type { IAutoMovieBuiltRouteLowConnector } from "./IAutoMovieBuiltRouteLowConnector";
import type { IAutoMovieBuiltRouteLowHeadroom } from "../errors/IAutoMovieBuiltRouteLowHeadroom";
import type { IAutoMovieBuiltRouteLowLanding } from "./IAutoMovieBuiltRouteLowLanding";
import type { IAutoMovieBuiltRouteNarrowConnector } from "./IAutoMovieBuiltRouteNarrowConnector";
import type { IAutoMovieBuiltRouteOffFloor } from "../errors/IAutoMovieBuiltRouteOffFloor";
import type { IAutoMovieBuiltRouteUnavailableEndpoint } from "../errors/IAutoMovieBuiltRouteUnavailableEndpoint";
import type { IAutoMovieBuiltRouteOneWayConnector } from "./IAutoMovieBuiltRouteOneWayConnector";
import type { IAutoMovieBuiltRouteOpeningWithoutConnector } from "./IAutoMovieBuiltRouteOpeningWithoutConnector";
import type { IAutoMovieBuiltRouteUnavailableLanding } from "./IAutoMovieBuiltRouteUnavailableLanding";
import type { IAutoMovieBuiltRouteUnreachable } from "../errors/IAutoMovieBuiltRouteUnreachable";

/**
 * Inputs, routes and refusals of the deterministic walking-route planner
 * `AutoMovieEngineBuiltRoute.plan` over a built environment.
 *
 * A route runs on walkable surfaces and through declared connectors only, and
 * keeps a disc of the stated radius clear of every floor edge, hole rim and
 * staged obstacle. It uses only what is open at the planned time and high
 * enough for the mover. When no such route exists, the result reports the cause,
 * a fix and the available preview progress.
 */
export namespace IAutoMovieBuiltRoute {
  /** What a route is planned from. */
  export interface IProps {
    /** Where the mover stands. */
    from: IEnd;

    /** Where it arrives. */
    to: IEnd;

    /**
     * The mover's disc radius in metres, positive: half a walker's shoulder
     * breadth, or a wheelchair's half width. The route keeps this distance from
     * every edge of the floor it crosses and from every obstacle.
     *
     * @exclusiveMinimum 0
     */
    radius: number;

    /**
     * Nonnegative headroom required above the floor, in metres. Use the
     * mover's standing height, or zero to request no additional headroom.
     * Connectors and bounded spaces must provide this much height.
     *
     * @minimum 0
     */
    height: number;

    /**
     * Shot-local second the route is walked at. A surface or connector whose
     * `availableFrom` is later is not used.
     */
    at: number;

    /**
     * Ramer–Douglas–Peucker tolerance in metres for simplifying the route. A
     * floor point is dropped only when the shortcut still keeps the radius, and
     * a connector point only within the connector's width margin. Zero or a
     * negative value keeps every bend.
     */
    tolerance: number;

    /**
     * Static footprints the route walks round, such as staged furniture; none
     * when absent.
     */
    obstacles?: readonly IObstacle[];
  }

  /** One end of a route. */
  export interface IEnd {
    /** The logical space it is in; an undeclared id throws. */
    space: string;

    /** World metres; only `x` and `z` are read. */
    point: IAutoMovieVector3;
  }

  /** A static footprint in one logical space. */
  export interface IObstacle {
    /** The logical space whose floors it stands on. */
    space: string;

    /**
     * A simple ring of at least three world points in either winding; only `x`
     * and `z` are read.
     */
    footprint: readonly IAutoMovieVector3[];
  }

  /** A complete route or findings with the available preview progress. */
  export type IResult = IAutoMovieResult<IAutoMovieRouteAttempt.IComplete<IRoute>, IError, IAutoMovieRouteAttempt.IFallback<IRoute>>;

  /** The available route or origin, or null if no placement was admitted. */
  export type IRouteAttempt = IAutoMovieRouteAttempt<IRoute>;

  /** A dimension constraint, endpoint placement error or blocked route. */
  export type IError =
    | IAutoMovieBuiltRouteDimensionError
    | IEndpointError
    | IAutoMovieBuiltRouteUnreachable;

  /** The reason an independent endpoint cannot be placed. */
  export type IEndpointError =
    | IAutoMovieBuiltRouteOffFloor
    | IAutoMovieBuiltRouteCramped
    | IAutoMovieBuiltRouteUnavailableEndpoint
    | IAutoMovieBuiltRouteLowHeadroom;

  /** A clear route from one end to the other. */
  export interface IRoute {
    /**
     * World waypoints from the start to the goal. A floor point takes its
     * surface's height and a connector point keeps its authored height. The
     * list passes unchanged as `IAutoMovieFollowPathMotion.IProps.waypoints` or
     * as an `IAutoMovieCrowdAgent.goal`. A route from a point to itself has one
     * waypoint.
     */
    waypoints: IAutoMovieVector3[];

    /** The same route split where it changes between floor and connector. */
    legs: ILeg[];

    /** Length of the waypoint polyline in metres, measured in 3D. */
    length: number;
  }

  /** One stretch of a route. */
  export type ILeg =
    | IAutoMovieBuiltRouteFloorLeg
    | IAutoMovieBuiltRouteConnectorLeg;

  /** One cause that stops a route. */
  export type IBlocker =
    | IAutoMovieBuiltRouteNarrowConnector
    | IAutoMovieBuiltRouteLowConnector
    | IAutoMovieBuiltRouteClosedConnector
    | IAutoMovieBuiltRouteOneWayConnector
    | IAutoMovieBuiltRouteLandingOffFloor
    | IAutoMovieBuiltRouteCrampedLanding
    | IAutoMovieBuiltRouteUnavailableLanding
    | IAutoMovieBuiltRouteLowLanding
    | IAutoMovieBuiltRouteFloorSplit
    | IAutoMovieBuiltRouteOpeningWithoutConnector;
}
