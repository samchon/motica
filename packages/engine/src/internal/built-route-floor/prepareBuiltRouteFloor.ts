import type { IAutoMovieVector3 } from "@automovie/interface";

import {
  prepareClosestPointOnSegmentXZ,
} from "../segment-geometry/segmentDistanceOperations/prepareClosestPointOnSegmentXZ";
import { BUILT_ROUTE_CLEARANCE_SLACK } from "./BUILT_ROUTE_CLEARANCE_SLACK";
import type { IBuiltRouteFloor } from "./IBuiltRouteFloor";
import type { IBuiltRouteFloorBoundary } from "./IBuiltRouteFloorBoundary";
import type { IBuiltRouteFloorEdge } from "./IBuiltRouteFloorEdge";
import type { IBuiltRouteFloorGrid } from "./IBuiltRouteFloorGrid";
import type { IBuiltRouteFloorProps } from "./IBuiltRouteFloorProps";
import { arcNodes } from "./arcNodes";
import { isBuiltRouteFloorPointClear } from "./isBuiltRouteFloorPointClear";
import { prepareBuiltRouteFloorBoundary } from "./prepareBuiltRouteFloorBoundary";
import {
  prepareBuiltRouteFloorEdgeGrid,
} from "./prepareBuiltRouteFloorEdgeGrid";

/**
 * Where a disc of one radius can stand on one walkable surface, with the
 * staged obstacles of its space cut out, and the corners a shortest clear path
 * bends at.
 *
 * The clear region is the surface eroded by the disc. It is never built as a
 * polygon: an erosion changes topology wherever a hole or obstacle lies within
 * the radius of a wall or of another hole, and representing that needs a
 * polygon boolean the engine does not have, while a miter inset (the stock
 * building's wall setback) can only refuse it. The region is read instead
 * through its exact predicates. A point is clear when it lies on the surface,
 * outside every obstacle and at least the radius from every ring edge. A
 * segment between clear points is clear when every edge is at least the radius
 * away: it can then cross no edge, so it never leaves the region it started
 * in. Cuts may overlap each other and the outer ring, because no predicate
 * needs their union.
 *
 * Shortest paths in such a region are tangents and radius-`r` arcs round the
 * corners the region wraps: reflex vertices of the outer ring and convex
 * corners of holes and obstacles. Where two rings cross, the free region's
 * corner is convex, so no path bends there. Each arc is replaced by the
 * vertices of the polygon circumscribing it, in steps of at most a quarter of
 * a half turn, so every chord between them is tangent to the arc and stays
 * exactly `r` from its corner. A path through these nodes is clear and at most
 * the circumscription's excess longer than the exact one. A corner node under
 * too little headroom is dropped.
 *
 * Every ring is rewound so the free side lies to its left, which makes a right
 * turn the mark of a wrapped corner and makes the result independent of how a
 * ring was authored. Nodes are sorted by plan coordinates so the search's ties
 * fall the same way whatever the record order. Clearance compares against the
 * radius with a relative slack of 1e-9, which absorbs the rounding of nodes
 * placed exactly on an arc.
 *
 * The clearance tests read only the edges near the tested point or segment,
 * found in a uniform grid of cells over the floor's edges. A cell lists every
 * edge passing within a hair of it, and a test visits every cell within the
 * radius of what it tests, so an edge it skips is farther than the radius and
 * could not have failed the test: the answers are those of a test against
 * every edge.
 */
export function prepareBuiltRouteFloor(
  props: IBuiltRouteFloorProps,
): IBuiltRouteFloor {
  const { rings, placeOuter, cuts }: IBuiltRouteFloorBoundary =
    prepareBuiltRouteFloorBoundary(props);
  const edges: IBuiltRouteFloorEdge[] = rings.flatMap(
    (ring: IAutoMovieVector3[]): IBuiltRouteFloorEdge[] =>
      ring.map(
        (from: IAutoMovieVector3, index: number): IBuiltRouteFloorEdge => ({
          from,
          to: ring[(index + 1) % ring.length]!,
          closest: prepareClosestPointOnSegmentXZ(
            from,
            ring[(index + 1) % ring.length]!,
          ),
        }),
      ),
  );
  const grid: IBuiltRouteFloorGrid = prepareBuiltRouteFloorEdgeGrid(
    edges,
    props.radius,
  );
  const minimumClearance: number = props.radius * (1 - BUILT_ROUTE_CLEARANCE_SLACK);
  const floor: IBuiltRouteFloor = {
    space: props.space,
    surface: props.surface,
    radius: props.radius,
    minimumClearance,
    canFitDisc: minimumClearance <= grid.maximumDiscRadius,
    headroom: props.headroom,
    placeOuter,
    cuts,
    ground: props.ground,
    edges,
    grid,
    corners: [],
    cornerDistances: null,
  };
  // A disc must fit within the plan bounds before it can fit any of the
  // polygons they contain. Skip arc construction for an impossible radius.
  if (!floor.canFitDisc) return floor;
  const corners: IAutoMovieVector3[] = rings
    .flatMap((ring: IAutoMovieVector3[]): IAutoMovieVector3[] =>
      arcNodes(ring, props.radius),
    )
    .filter(
      (node: IAutoMovieVector3): boolean =>
        isBuiltRouteFloorPointClear(floor, node) && floor.headroom(node),
    )
    .sort(
      (a: IAutoMovieVector3, b: IAutoMovieVector3): number =>
        a.x - b.x || a.z - b.z,
    );
  floor.corners = corners.filter(
    (node: IAutoMovieVector3, index: number): boolean =>
      index === 0 ||
      node.x !== corners[index - 1]!.x ||
      node.z !== corners[index - 1]!.z,
  );
  return floor;
}
