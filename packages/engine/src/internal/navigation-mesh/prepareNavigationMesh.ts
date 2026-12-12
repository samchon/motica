import type {
  IAutoMovieConstraintError,
  IAutoMovieVector3,
} from "@automovie/interface";

import { AutoMovieEngineKeyframeSearch } from "../../math/AutoMovieEngineKeyframeSearch";
import { AutoMovieEngineMath } from "../../math/AutoMovieEngineMath";
import type { AutoMovieEngineNavigationMesh } from "../../space/AutoMovieEngineNavigationMesh";
import type { IBinaryMinHeap } from "../priority-queue/IBinaryMinHeap";
import { createBinaryMinHeap } from "../priority-queue/createBinaryMinHeap";
import type { IAxisAlignedClipPolicy } from "../segment-geometry/IAxisAlignedClipPolicy";
import { clipAxisAlignedInterval } from "../segment-geometry/clipAxisAlignedInterval";
import { navigationConstraintError } from "./navigationConstraintError";
import { navigationRouteError } from "./navigationRouteError";
import { prepareWalkingCorridor } from "./prepareWalkingCorridor";

/** Admit the authored mesh and prepare its fixed walking and link queries. */
export function prepareNavigationMesh(
  props: AutoMovieEngineNavigationMesh.IProps,
): AutoMovieEngineNavigationMesh.IPreparationResult {
  const {
    area,
    radius,
    height,
    slope = 45,
    step = 0,
    ground: y = 0,
    obstacles = [],
    links = [],
  }: AutoMovieEngineNavigationMesh.IProps = props;
  const errors: IAutoMovieConstraintError[] = [];
  if (!Number.isFinite(radius) || radius <= 0)
    errors.push(navigationConstraintError(
      "$input.radius",
      "range",
      radius,
      "A finite positive radius in metres",
      "Use a finite positive radius.",
    ));
  const validHeight: boolean = Number.isFinite(height) && height > 0;
  if (!validHeight)
    errors.push(navigationConstraintError(
      "$input.height",
      "range",
      height,
      "A finite positive height in metres",
      "Use a finite positive height.",
    ));
  if (!(slope >= 0 && slope <= 90))
    errors.push(navigationConstraintError(
      "$input.slope",
      "range",
      slope,
      "An incline from 0 to 90 degrees",
      "Use an incline from 0 to 90 degrees.",
    ));
  if (!Number.isFinite(step) || step < 0)
    errors.push(navigationConstraintError(
      "$input.step",
      "range",
      step,
      "A finite nonnegative step in metres",
      "Use a finite nonnegative step.",
    ));
  const head: number = y + height;
  if (!Number.isFinite(y) || (validHeight && !Number.isFinite(head)))
    errors.push(navigationConstraintError(
      "$input.ground",
      "range",
      y,
      "A ground elevation with finite headroom",
      "Use a ground elevation with finite headroom.",
    ));
  const outer: IRectangle | null = rectangle(area.outer.points);
  if (outer === null)
    errors.push(navigationConstraintError(
      "$input.area.outer",
      "topology",
      area.outer.points,
      "A rectangular XZ ring",
      "Use a rectangular XZ ring.",
    ));
  const cuts: IRectangle[] = [];
  for (const [index, ring] of area.holes.entries()) {
    const hole: IRectangle | null = rectangle(ring.points);
    if (
      hole === null ||
      (outer !== null && (
        hole.min.x <= outer.min.x ||
        hole.max.x >= outer.max.x ||
        hole.min.z <= outer.min.z ||
        hole.max.z >= outer.max.z
      ))
    )
      errors.push(navigationConstraintError(
        `$input.area.holes[${index}]`,
        "topology",
        ring.points,
        "A rectangle strictly inside the outer ring",
        "Use a rectangle strictly inside the outer ring.",
      ));
    else cuts.push(hole);
  }
  for (const [index, obstacle] of obstacles.entries()) {
    const base: number = obstacle.bottom ?? -Infinity;
    const top: number = obstacle.top ?? Infinity;
    const cut: IRectangle | null = rectangle(obstacle.footprint);
    if (cut === null || !(base <= top))
      errors.push(navigationConstraintError(
        `$input.obstacles[${index}]`,
        "topology",
        obstacle,
        "A rectangular prism with ordered bounds",
        "Use a rectangular prism with ordered bounds.",
      ));
    else if (base < head && top > y) cuts.push(cut);
  }
  const mesh: IPartition | null = outer === null || errors.length !== 0
    ? null
    : partition(
        offset(outer, -radius),
        cuts.map((cut: IRectangle): IRectangle => offset(cut, radius)),
        y,
      );
  if (mesh !== null && mesh.cells.length === 0)
    errors.push(navigationConstraintError(
      "$input.area",
      "topology",
      area,
      "A walkable area wide enough for the mover's clearance",
      "Widen the walkable area or reduce the radius.",
    ));
  const holds: ((point: IAutoMovieVector3) => boolean) | null =
    mesh === null || mesh.cells.length === 0
      ? null
      : (point: IAutoMovieVector3): boolean =>
          point.y === y &&
          mesh.cells.some((cell: IRectangle): boolean =>
            covers(cell, point.x, point.z),
          );
  const nodes: IAutoMovieVector3[] = mesh?.corners ?? [];
  const crossings: ICrossing[] = [];
  for (const [index, link] of links.entries()) {
    const fromOnMesh: boolean = holds?.(link.from) ?? false;
    const toOnMesh: boolean = holds?.(link.to) ?? false;
    if (holds !== null && !fromOnMesh)
      errors.push(navigationConstraintError(
        `$input.links[${index}].from`,
        "topology",
        link.from,
        "A departure point on the prepared mesh",
        "Put the departure point on the prepared mesh.",
        { point: link.from },
      ));
    if (holds !== null && !toOnMesh)
      errors.push(navigationConstraintError(
        `$input.links[${index}].to`,
        "topology",
        link.to,
        "An arrival point on the prepared mesh",
        "Put the arrival point on the prepared mesh.",
        { point: link.to },
      ));
    const length: number | undefined = fromOnMesh && toOnMesh
      ? distance(link.from, link.to)
      : undefined;
    const cost: number | undefined = link.cost ?? length;
    if (cost !== undefined && (!Number.isFinite(cost) || cost < 0)) {
      errors.push(navigationConstraintError(
        `$input.links[${index}].cost`,
        "range",
        cost,
        "A finite nonnegative link cost",
        "Use a finite nonnegative link cost.",
      ));
      continue;
    }
    if (cost === undefined || length === undefined) continue;
    const from: number = nodes.length;
    const to: number = from + 1;
    nodes.push({ ...link.from }, { ...link.to });
    crossings.push({ from, to, cost, length, link: link.id });
    if (link.both === true)
      crossings.push({ from: to, to: from, cost, length, link: link.id });
  }
  if (mesh === null || holds === null || errors.length !== 0)
    return { success: false, value: null, errors };
  const clear: AutoMovieEngineNavigationMesh.IPrepared["clear"] = prepareClear(mesh.cells, y);
  const corridor: ReturnType<typeof prepareWalkingCorridor> = crossings.length === 0
    ? prepareWalkingCorridor(mesh.cells, y)
    : null;
  const graph: IEdge[][] = nodes.map((): IEdge[] => []);
  for (let to: number = 1; corridor === null && to < nodes.length; ++to)
    for (let from: number = 0; from < to; ++from)
      if (clear(nodes[from]!, nodes[to]!)) {
        const length: number = distance(nodes[from]!, nodes[to]!);
        graph[from]!.push({ to, length, cost: length, link: null });
        graph[to]!.push({ to: from, length, cost: length, link: null });
      }
  for (const { from, ...edge } of crossings) graph[from]!.push(edge);
  const route: AutoMovieEngineNavigationMesh.IPrepared["route"] = prepareRoute(
    mesh.cells,
    nodes,
    graph,
    clear,
    holds,
    crossings.some((edge: ICrossing): boolean => edge.cost < edge.length),
    corridor,
  );
  return {
    success: true,
    value: {
      polygons: mesh.cells.map((cell: IRectangle): IAutoMovieVector3[] => [
        { ...cell.min, y },
        { x: cell.min.x, y, z: cell.max.z },
        { ...cell.max, y },
        { x: cell.max.x, y, z: cell.min.z },
      ]),
      nearest: prepareNearest(mesh.cells, y),
      route,
      clear,
    },
  };
}

interface IPlanPoint {
  x: number;
  z: number;
}

interface IRectangle {
  min: IPlanPoint;
  max: IPlanPoint;
}

interface IPartition {
  cells: IRectangle[];
  corners: IAutoMovieVector3[];
}

interface IEdge {
  to: number;
  length: number;
  cost: number;
  link: string | null;
}

interface ICrossing extends IEdge {
  from: number;
}

interface IQueueEntry {
  node: number;
  cost: number;
}

interface IStep {
  from: number;
  edge: IEdge;
}

/** Recover the sides of a rectangle from its four consecutive corners. */
function rectangle(points: readonly IAutoMovieVector3[]): IRectangle | null {
  if (points.length !== 4) return null;
  const a: IAutoMovieVector3 = points[0]!;
  const c: IAutoMovieVector3 = points[2]!;
  const x: number = c.x - a.x;
  const z: number = c.z - a.z;
  if (x === 0 || z === 0 || !Number.isFinite(Math.hypot(x, z))) return null;
  const b: IAutoMovieVector3 = points[1]!;
  const d: IAutoMovieVector3 = points[3]!;
  if (
    !(
      (b.x === a.x && b.z === c.z && d.x === c.x && d.z === a.z) ||
      (d.x === a.x && d.z === c.z && b.x === c.x && b.z === a.z)
    )
  )
    return null;
  return {
    min: { x: Math.min(a.x, c.x), z: Math.min(a.z, c.z) },
    max: { x: Math.max(a.x, c.x), z: Math.max(a.z, c.z) },
  };
}

/** Miter each rectangle. Round an inexact offset toward less walkable area. */
function offset(rect: IRectangle, amount: number): IRectangle {
  return {
    min: { x: shift(rect.min.x, -amount), z: shift(rect.min.z, -amount) },
    max: { x: shift(rect.max.x, amount), z: shift(rect.max.z, amount) },
  };
}

function shift(value: number, delta: number): number {
  const shifted: number = value + delta;
  return Math.abs(shifted - value) < Math.abs(delta)
    ? AutoMovieEngineMath.adjacentFloat64(shifted, delta > 0)
    : shifted;
}

/** Partition at cut edges. Every open cell is wholly free or wholly blocked. */
function partition(
  inner: IRectangle,
  cuts: readonly IRectangle[],
  y: number,
): IPartition {
  const cells: IRectangle[] = [];
  const corners: IAutoMovieVector3[] = [];
  if (!(inner.min.x < inner.max.x && inner.min.z < inner.max.z))
    return { cells, corners };
  const xs: number[] = axisCuts(inner, cuts, "x");
  const zs: number[] = axisCuts(inner, cuts, "z");
  const admitted: boolean[][] = [];
  for (let x: number = 0; x < xs.length - 1; ++x) {
    const column: boolean[] = [];
    admitted.push(column);
    for (let z: number = 0; z < zs.length - 1; ++z) {
      const cell: IRectangle = {
        min: { x: xs[x]!, z: zs[z]! },
        max: { x: xs[x + 1]!, z: zs[z + 1]! },
      };
      const free: boolean = !cuts.some(
        (cut: IRectangle): boolean =>
          cut.min.x < cell.max.x &&
          cut.max.x > cell.min.x &&
          cut.min.z < cell.max.z &&
          cut.max.z > cell.min.z,
      );
      column.push(free);
      if (free) cells.push(cell);
    }
  }
  // A shortest walk can bend only at a reflex vertex or a point junction.
  for (let x: number = 1; x < xs.length - 1; ++x)
    for (let z: number = 1; z < zs.length - 1; ++z) {
      const sw: boolean = admitted[x - 1]![z - 1]!;
      const nw: boolean = admitted[x - 1]![z]!;
      const se: boolean = admitted[x]![z - 1]!;
      const ne: boolean = admitted[x]![z]!;
      const count: number = Number(sw) + Number(nw) + Number(se) + Number(ne);
      if (count === 3 || (count === 2 && sw === ne))
        corners.push({ x: xs[x]!, y, z: zs[z]! });
    }
  return { cells, corners };
}

function axisCuts(
  inner: IRectangle,
  cuts: readonly IRectangle[],
  axis: "x" | "z",
): number[] {
  const low: number = inner.min[axis];
  const high: number = inner.max[axis];
  const coordinates: number[] = [low, high];
  for (const cut of cuts) {
    if (cut.min[axis] > low && cut.min[axis] < high)
      coordinates.push(cut.min[axis]);
    if (cut.max[axis] > low && cut.max[axis] < high)
      coordinates.push(cut.max[axis]);
  }
  coordinates.sort((a: number, b: number): number => a - b);
  return coordinates.filter(
    (coordinate: number, index: number): boolean =>
      index === 0 || coordinate !== coordinates[index - 1],
  );
}

function covers(rect: IRectangle, x: number, z: number): boolean {
  return (
    x >= rect.min.x && x <= rect.max.x && z >= rect.min.z && z <= rect.max.z
  );
}

/** Cover the segment parameter by the union of its slab-clipped intervals. */
function prepareClear(
  cells: readonly IRectangle[],
  y: number,
): AutoMovieEngineNavigationMesh.IPrepared["clear"] {
  const axes: readonly ("x" | "z")[] = ["x", "z"];
  const policy: IAxisAlignedClipPolicy = {
    vector: "endpoint",
    limit: 1,
    parallelTolerance: 0,
    parallelEquality: true,
    acceptsTouch: true,
  };
  return (from: IAutoMovieVector3, to: IAutoMovieVector3): boolean => {
    if (from.y !== y || to.y !== y) return false;
    let first: number = 0;
    let limit: number = cells.length;
    const origin: number = from.x;
    const step: number = to.x - origin;
    if (cells.length > 1 && Number.isFinite(step)) {
      const magnitude: number = Math.abs(step);
      // The partition emits X strips in order. Compare their ends in the same
      // rounded parameter space as the slab clip, increasing with world X
      // even on a reverse query. A parallel query reads the closed X slabs.
      const coordinate: (x: number) => number =
        step === 0 ? (x) => x : (x) => (x - origin) / magnitude;
      const direction: number = Math.sign(step);
      const low: number = step === 0 ? origin : Math.min(0, direction);
      const high: number = step === 0 ? origin : Math.max(0, direction);
      first = AutoMovieEngineKeyframeSearch.prepareFirstAtOrAfter(
        cells.length,
        (index: number): number => coordinate(cells[index]!.max.x),
      )(low);
      limit = AutoMovieEngineKeyframeSearch.prepareFirstAfter(
        cells.length,
        (index: number): number => coordinate(cells[index]!.min.x),
      )(high);
    }
    const intervals: [number, number][] = [];
    for (let index: number = first; index < limit; ++index) {
      const span: [number, number] | null = clipAxisAlignedInterval(
        axes,
        from,
        to,
        cells[index]!,
        policy,
      );
      if (span === null) continue;
      if (span[0] === 0 && span[1] === 1) return true;
      intervals.push(span);
    }
    intervals.sort(
      (a: [number, number], b: [number, number]): number => a[0] - b[0],
    );
    let reached: number = 0;
    for (const [start, end] of intervals) {
      if (start > reached) return false;
      reached = Math.max(reached, end);
      if (reached === 1) return true;
    }
    return false;
  };
}

function prepareNearest(
  cells: readonly IRectangle[],
  y: number,
): AutoMovieEngineNavigationMesh.IPrepared["nearest"] {
  return (point, within) => nearestProjection(cells, y, point, within);
}

/** The closest rectangle projection accepted by the query. */
function nearestProjection(
  cells: readonly IRectangle[],
  y: number,
  point: IAutoMovieVector3,
  within: number,
  accepts?: (point: IAutoMovieVector3) => boolean,
): IAutoMovieVector3 | null {
  // Detour's findNearestPoly validates its query centre before projecting.
  if (!finitePoint(point)) return null;
  let best: IAutoMovieVector3 | null = null;
  let budget: number = within;
  const dy: number = point.y - y;
  for (const cell of cells) {
    const x: number = AutoMovieEngineMath.clamp(point.x, cell.min.x, cell.max.x);
    const z: number = AutoMovieEngineMath.clamp(point.z, cell.min.z, cell.max.z);
    const reach: number = Math.hypot(x - point.x, dy, z - point.z);
    if (reach < budget || (reach === budget && best === null)) {
      const projected: IAutoMovieVector3 = { x, y, z };
      if (accepts !== undefined && !accepts(projected)) continue;
      best = projected;
      budget = reach;
    }
  }
  return best;
}

function finitePoint(point: IAutoMovieVector3): boolean {
  return Number.isFinite(point.x) && Number.isFinite(point.y) && Number.isFinite(point.z);
}

/**
 * Search visibility edges and authored crossings with Godot's heap and strict
 * relaxation (7c97c297793ce, nav_mesh_queries_3d.cpp, build_path_corridor).
 * A discounted link can beat any distance estimate, so use zero heuristic.
 */
function prepareRoute(
  cells: readonly IRectangle[],
  nodes: readonly IAutoMovieVector3[],
  graph: readonly (readonly IEdge[])[],
  clear: AutoMovieEngineNavigationMesh.IPrepared["clear"],
  holds: (point: IAutoMovieVector3) => boolean,
  hasShortcut: boolean,
  corridor: ReturnType<typeof prepareWalkingCorridor>,
): AutoMovieEngineNavigationMesh.IPrepared["route"] {
  const start: number = nodes.length;
  const goal: number = start + 1;
  return (
    from: IAutoMovieVector3,
    to: IAutoMovieVector3,
  ): AutoMovieEngineNavigationMesh.IRouteResult => {
    const fromOnMesh: boolean = holds(from);
    const toOnMesh: boolean = holds(to);
    const errors: ReturnType<typeof navigationRouteError>[] = [];
    if (!fromOnMesh) errors.push(navigationRouteError("offFloor", "from", from));
    if (!toOnMesh) errors.push(navigationRouteError("offFloor", "to", to));
    if (!fromOnMesh) return { success: false, value: null, errors };
    const refused = (
      route: AutoMovieEngineNavigationMesh.IRoute | null = null,
    ): AutoMovieEngineNavigationMesh.IRouteResult => ({
      success: false,
      value: route !== null && route.length > 0
        ? { type: "partial", route }
        : { type: "unavailable", origin: { ...from } },
      errors,
    });
    const direct: boolean = toOnMesh && clear(from, to);
    const directLength: number = direct ? distance(from, to) : 0;
    if (direct && !hasShortcut)
      return {
        success: true,
        value: {
          type: "complete",
          route: { waypoints: [{ ...from }, { ...to }], links: [], length: directLength },
        },
      };
    if (corridor !== null) {
      const endpoint: IAutoMovieVector3 | null = toOnMesh
        ? to
        : nearestProjection(cells, from.y, to, Infinity);
      if (endpoint === null) return refused();
      const waypoints: IAutoMovieVector3[] = corridor(from, endpoint);
      let length: number = 0;
      for (let i: number = 1; i < waypoints.length; ++i)
        length += distance(waypoints[i - 1]!, waypoints[i]!);
      const value: AutoMovieEngineNavigationMesh.IRoute = { waypoints, length, links: [] };
      return toOnMesh ? { success: true, value: { type: "complete", route: value } } : refused(value);
    }
    const queue: IBinaryMinHeap<IQueueEntry> = createBinaryMinHeap(
      (a: IQueueEntry, b: IQueueEntry): boolean =>
        a.cost < b.cost || (a.cost === b.cost && a.node < b.node),
    );
    const costs: number[] = new Array<number>(goal + 1).fill(Infinity);
    const previous: (IStep | undefined)[] = new Array<IStep | undefined>(
      goal + 1,
    );
    const relax: (node: number, edge: IEdge) => void = (
      node: number,
      edge: IEdge,
    ): void => {
      const cost: number = costs[node]! + edge.cost;
      if (cost >= costs[edge.to]!) return;
      costs[edge.to] = cost;
      previous[edge.to] = { from: node, edge };
      queue.push({ node: edge.to, cost });
    };
    const walk: (
      node: number,
      next: number,
      a: IAutoMovieVector3,
      b: IAutoMovieVector3,
    ) => void = (
      node: number,
      next: number,
      a: IAutoMovieVector3,
      b: IAutoMovieVector3,
    ): void => {
      if (!clear(a, b)) return;
      const length: number = distance(a, b);
      relax(node, { to: next, length, cost: length, link: null });
    };
    costs[start] = 0;
    if (direct)
      relax(start, {
        to: goal,
        length: directLength,
        cost: directLength,
        link: null,
      });
    nodes.forEach((point: IAutoMovieVector3, node: number): void =>
      walk(start, node, from, point),
    );
    while (queue.size() > 0) {
      const { node, cost }: IQueueEntry = queue.pop();
      if (cost !== costs[node]) continue;
      if (node === goal)
        return {
          success: true,
          value: { type: "complete", route: buildRoute(nodes, previous, from, to, goal) },
        };
      for (const edge of graph[node]!) relax(node, edge);
      if (toOnMesh) walk(node, goal, nodes[node]!, to);
    }
    if (toOnMesh) errors.push(navigationRouteError("unreachable", "to", to));
    // Reuse Detour's reconstructed partial route and Godot's projection onto
    // a reached polygon. Each projected endpoint needs a clear attachment to
    // the origin or a finite-cost visibility node from this search.
    const endpoint: IAutoMovieVector3 | null = nearestProjection(
      cells,
      from.y,
      to,
      Infinity,
      (point): boolean => {
        let best: number = Infinity;
        for (let node: number = 0; node <= start; ++node) {
          if (!Number.isFinite(costs[node])) continue;
          const anchor: IAutoMovieVector3 = node === start ? from : nodes[node]!;
          const length: number = distance(anchor, point);
          const cost: number = costs[node]! + length;
          if (cost >= best || !clear(anchor, point)) continue;
          best = cost;
          previous[goal] = { from: node, edge: { to: goal, length, cost: length, link: null } };
        }
        return best < Infinity;
      },
    );
    return endpoint === null ? refused() : refused(buildRoute(nodes, previous, from, endpoint, goal));
  };
}

function buildRoute(
  nodes: readonly IAutoMovieVector3[],
  previous: readonly (IStep | undefined)[],
  from: IAutoMovieVector3,
  to: IAutoMovieVector3,
  goal: number,
): AutoMovieEngineNavigationMesh.IRoute {
  const steps: IEdge[] = [];
  for (
    let step: IStep | undefined = previous[goal];
    step !== undefined;
    step = previous[step.from]
  )
    steps.push(step.edge);
  const waypoints: IAutoMovieVector3[] = [{ ...from }];
  const links: AutoMovieEngineNavigationMesh.IRouteLink[] = [];
  let length: number = 0;
  for (const step of steps.reverse()) {
    if (step.link !== null)
      links.push({ waypoint: waypoints.length - 1, link: step.link });
    else if (step.length === 0 && steps.length > 1) continue;
    waypoints.push({ ...(step.to === goal ? to : nodes[step.to]!) });
    length += step.length;
  }
  return { waypoints, links, length };
}

function distance(a: IAutoMovieVector3, b: IAutoMovieVector3): number {
  return Math.hypot(a.x - b.x, a.z - b.z);
}
