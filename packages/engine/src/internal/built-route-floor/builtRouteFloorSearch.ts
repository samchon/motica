import type { IAutoMovieVector3 } from "@automovie/interface";

import { bracketedBisection } from "../numeric-search/bracketedSearch/bracketedBisection";
import type { IBinaryMinHeap } from "../priority-queue/IBinaryMinHeap";
import { createBinaryMinHeap } from "../priority-queue/createBinaryMinHeap";
import { horizontalDistance } from "../vectors/vector3/horizontalDistance";
import type { IBuiltRouteFloor } from "./IBuiltRouteFloor";
import type { ISearchEntry } from "./ISearchEntry";
import { isBuiltRouteFloorPointClear } from "./isBuiltRouteFloorPointClear";
import { isBuiltRouteFloorSweepClear } from "./isBuiltRouteFloorSweepClear";
import { prepareCornerDistances } from "./prepareCornerDistances";

/**
 * The shortest clear plan path between two clear points of one floor, or null
 * when the floor falls apart between them at its radius.
 *
 * A* over the floor's clearance visibility graph: its corner nodes plus the two
 * ends, an edge wherever the disc can slide straight between two nodes. The
 * search follows Godot Engine (MIT), `NavMeshQueries3D::
 * _query_task_build_path_corridor` in
 * modules/navigation_3d/3d/nav_mesh_queries_3d.cpp:319-512 at 7c97c2977: the
 * heap is ordered by distance travelled plus straight-line distance to the
 * destination, a node is relaxed only by a strictly shorter travel, and the
 * search stops when the destination leaves the heap. Godot's nodes are navmesh
 * polygons and its taut path comes from the funnel afterwards; here the nodes
 * are the bends of the taut path themselves, so no funnel is needed.
 *
 * Ties are broken by node index, which is plan-coordinate order for corners
 * and puts the two ends last, so equal routes resolve the same way however the
 * record is ordered. The straight-line heuristic is consistent, so every node
 * leaves the heap with its final distance. A floor's fixed visibility graph
 * is prepared for its first obstructed search. Only connections to the query's
 * ends need new clearance tests.
 */
export function builtRouteFloorSearch(
  floor: IBuiltRouteFloor,
  from: IAutoMovieVector3,
  to: IAutoMovieVector3,
): IAutoMovieVector3[] | null {
  return search(floor, from, to, false);
}

/** Approach a requested point within the reached floor's clearance limits. */
export function builtRouteFloorApproach(
  floor: IBuiltRouteFloor,
  from: IAutoMovieVector3,
  to: IAutoMovieVector3,
): IAutoMovieVector3[] {
  return search(floor, from, to, true) ?? [from];
}

function search(
  floor: IBuiltRouteFloor,
  from: IAutoMovieVector3,
  to: IAutoMovieVector3,
  approach: boolean,
): IAutoMovieVector3[] | null {
  const canArrive: boolean = !approach ||
    (isBuiltRouteFloorPointClear(floor, to) && floor.headroom(to));
  if (canArrive && isBuiltRouteFloorSweepClear(floor, from, to)) return [from, to];
  const visibility: readonly Float64Array[] =
    (floor.cornerDistances ??= prepareCornerDistances(floor));
  const corners: number = floor.corners.length;
  const nodes: IAutoMovieVector3[] = [...floor.corners, from, to];
  const start: number = corners;
  const goal: number = corners + 1;
  const travelled: number[] = nodes.map((): number => Infinity);
  const back: number[] = nodes.map((): number => -1);
  const closed: boolean[] = nodes.map((): boolean => false);
  const heap: IBinaryMinHeap<ISearchEntry> = createBinaryMinHeap(
    (a: ISearchEntry, b: ISearchEntry): boolean =>
      a.estimate < b.estimate || (a.estimate === b.estimate && a.node < b.node),
  );
  travelled[start] = 0;
  heap.push({ node: start, estimate: horizontalDistance(from, to) });
  while (heap.size() > 0) {
    const { node }: ISearchEntry = heap.pop();
    if (closed[node] === true) continue;
    closed[node] = true;
    if (node === goal) break;
    for (let next: number = 0; next < nodes.length; ++next) {
      if (
        closed[next] ||
        next === start ||
        (next === goal && (node === start || !canArrive))
      ) continue;
      // An edge is taken when it is strictly shorter and clear. Testing the
      // length first skips the clearance sweep for edges that could not
      // relax anyway, and takes the same edges.
      const fixed: boolean = node < corners && next < corners;
      const length: number = fixed
        ? visibility[Math.max(node, next)]![Math.min(node, next)]!
        : horizontalDistance(nodes[node]!, nodes[next]!);
      const reach: number = travelled[node]! + length;
      if (reach >= travelled[next]!) continue;
      if (!fixed && !isBuiltRouteFloorSweepClear(floor, nodes[node]!, nodes[next]!)) continue;
      travelled[next] = reach;
      back[next] = node;
      heap.push({
        node: next,
        estimate: reach + horizontalDistance(nodes[next]!, to),
      });
    }
  }
  if (back[goal] !== -1) return pathTo(goal);
  if (!approach) return null;

  // Like Godot's closest point on a reached polygon, measure only points a
  // certified segment can reach from the settled visibility graph.
  let end: IAutoMovieVector3 = from;
  let endNode: number = start;
  let remaining: number = horizontalDistance(from, to);
  for (let node: number = 0; node <= start; ++node) {
    const corner: IAutoMovieVector3 = nodes[node]!;
    if (!closed[node] || !floor.headroom(corner)) continue;
    const candidate: IAutoMovieVector3 = approachAlongSweep(floor, corner, to);
    const distance: number = horizontalDistance(candidate, to);
    if (distance >= remaining) continue;
    end = candidate;
    endNode = node;
    remaining = distance;
  }
  const path: IAutoMovieVector3[] = pathTo(endNode);
  if (end !== nodes[endNode]) path.push(end);
  return path;

  function pathTo(end: number): IAutoMovieVector3[] {
    const path: IAutoMovieVector3[] = [];
    for (let node: number = end; node !== -1; node = back[node]!)
      path.push(nodes[node]!);
    return path.reverse();
  }
}

/** Retain the last checked clear point along a ray to the request. */
function approachAlongSweep(
  floor: IBuiltRouteFloor,
  from: IAutoMovieVector3,
  to: IAutoMovieVector3,
): IAutoMovieVector3 {
  let best: IAutoMovieVector3 = from;
  bracketedBisection((t: number): boolean => {
    const point: IAutoMovieVector3 = {
      x: from.x * (1 - t) + to.x * t,
      y: 0,
      z: from.z * (1 - t) + to.z * t,
    };
    const clear: boolean =
      isBuiltRouteFloorPointClear(floor, point) &&
      floor.headroom(point) &&
      isBuiltRouteFloorSweepClear(floor, from, point);
    if (clear) best = point;
    return clear;
  }, 0, 1, 2 ** -32, "lower");
  return best;
}
