import type {
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltRoute,
  IAutoMovieVector3,
} from "@automovie/interface";

import { builtRouteSimplify } from "../internal/built-route/builtRouteSimplify";
import { planBuiltRoute } from "../internal/built-route/planBuiltRoute";

/** Plan walking routes through a built environment. */
export namespace AutoMovieEngineBuiltRoute {
  /**
   * Simplify a route with Ramer–Douglas–Peucker, preserving its endpoints.
   *
   * @param points The route's ordered world positions.
   * @param tolerance The maximum discarded deviation, in metres.
   * @param shortcut Whether the chord between two kept positions is clear.
   * @returns The retained positions, in route order.
   */
  export function simplify(
    points: readonly IAutoMovieVector3[],
    tolerance: number,
    shortcut: (from: IAutoMovieVector3, to: IAutoMovieVector3) => boolean,
  ): IAutoMovieVector3[] {
    return builtRouteSimplify(points, tolerance, shortcut);
  }

  /**
   * Plan the shortest clear walking route between two points of a built
   * environment, or refuse with the cause and a fix.
   *
   * The route stays on the environment's walkable surfaces and changes space
   * only through declared connectors. A connector is used only in its permitted
   * direction, only where its usable width is at least twice the radius and
   * only where its clear height is at least the mover's height. A connector
   * whose operation currently stands in a state driven `forward` or `reverse`
   * runs only that way. On a floor, the route keeps the radius from every outer
   * edge, hole rim and obstacle: corners are rounded by the polygon that
   * circumscribes a radius arc, in steps of at most 45 degrees. A connector run
   * raised above a floor of a space it stops at, such as a stair flight over
   * the floor at its foot, is an obstacle on that floor across its width.
   * Within one space the route stays on one walkable surface, and surfaces that
   * touch are not joined. A connector stop counts when its route point lies on
   * a walkable surface of the space it serves. The route enters and leaves at
   * the clear point one radius from the floor edge beside that stop.
   *
   * At the planned second `at`, a surface or connector whose `availableFrom` is
   * later is not used. Where a space states a volume, the route stands and
   * bends only where that volume reaches the mover's height above the floor;
   * this is read at the ends, beside connector stops and at every bend, which
   * is exact over one convex cell above a level floor.
   *
   * Cost is plan length on floors and 3D route length through connectors. The
   * result is simplified by Ramer–Douglas–Peucker at `tolerance`. Floor points
   * are dropped only when the shortcut stays clear, and connector points only
   * within the connector's spare width.
   *
   * The answer is a pure function of the record and the props, whatever the
   * order of connectors, surfaces, obstacles or ring vertices. Equal routes are
   * resolved by connector id and stop index between spaces, and by plan
   * coordinates within one, lowest first. Clearance is compared with a relative
   * slack of 1e-9 of the radius.
   *
   * An unreachable goal produces findings and any clear progress for preview.
   * The planner resolves the named endpoint spaces and reports
   * independent dimension constraints before preparing floor geometry. With
   * admitted dimensions it checks both endpoints in walking order. When both
   * endpoints are admitted but no route exists, the error lists reached spaces
   * and the typed blockers on their frontier.
   * Moving obstacles belong to crowd steering.
   *
   * The polyline search follows Godot Engine's `NavMeshQueries3D` (MIT). The
   * simplification is ported from its `simplify_path_segment`. Clearance tests
   * read only the floor edges a uniform grid puts near them, which gives the
   * same answers as testing every edge.
   *
   * @param environment The built environment walked through.
   * @param props The ends, the radius, the mover's height, the planned second,
   *   the tolerance and any obstacles.
   * @returns The route, with world waypoints for `followPathMotion` or a crowd
   *   agent's goal and the legs it is made of. An unsuccessful plan carries
   *   its findings and a partial route or an available origin.
   * @throws {Error} When an endpoint names an undeclared space.
   */
  export function plan(
    environment: IAutoMovieBuiltEnvironment,
    props: IAutoMovieBuiltRoute.IProps,
  ): IAutoMovieBuiltRoute.IResult {
    return planBuiltRoute(environment, props);
  }
}
