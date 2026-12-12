import type {
  IAutoMovieBuiltConnector,
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltRoute,
  IAutoMovieBuiltRouteDimensionError,
  IAutoMovieBuiltSpace,
  IAutoMovieVector3,
} from "@automovie/interface";

import { connectorStops } from "../built-connector/connectorStops";
import type { IBuiltRouteFloor } from "../built-route-floor/IBuiltRouteFloor";
import {
  builtRouteFloorApproach,
  builtRouteFloorSearch,
} from "../built-route-floor/builtRouteFloorSearch";
import {
  liftBuiltRouteFloorPoint,
} from "../built-route-floor/liftBuiltRouteFloorPoint";
import { requireBuiltSpace } from "../built-space-volume/requireBuiltSpace";
import type { IBinaryMinHeap } from "../priority-queue/IBinaryMinHeap";
import { createBinaryMinHeap } from "../priority-queue/createBinaryMinHeap";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import { equals } from "../vectors/vector3/equals";
import { horizontalDistance } from "../vectors/vector3/horizontalDistance";
import type { IConnectorGeometry } from "./IConnectorGeometry";
import type { IConnectorSpan } from "./IConnectorSpan";
import type { IPlacedEnd } from "./IPlacedEnd";
import type { IRouteEntry } from "./IRouteEntry";
import type { IRouteNode } from "./IRouteNode";
import type { IRouteStep } from "./IRouteStep";
import type { IRouteStop } from "./IRouteStop";
import type { ISpaceFloors } from "./ISpaceFloors";
import type { IStopFault } from "./IStopFault";
import { checkBuiltRouteDimensions } from "./checkBuiltRouteDimensions";
import { connectorNodes } from "./connectorNodes";
import { connectorSpan } from "./connectorSpan";
import { cumulativeLengths } from "./cumulativeLengths";
import { floorReader } from "./floorReader";
import { open } from "./open";
import { permits } from "./permits";
import { planPlan } from "./planPlan";
import { placeEnd } from "./placeEnd";
import { planLength } from "./planLength";
import { realizeLeg } from "./realizeLeg";
import { spatialDistance } from "./spatialDistance";
import { unreachable } from "./unreachable";

/** Resolve a clear route or describe the blocker at the settled frontier. */
export function planBuiltRoute(
  environment: IAutoMovieBuiltEnvironment,
  props: IAutoMovieBuiltRoute.IProps,
): IAutoMovieBuiltRoute.IResult {
  const spaces: Map<string, IAutoMovieBuiltSpace> = new Map();
  for (const space of environment.spaces)
    if (!spaces.has(space.id)) spaces.set(space.id, space);
  function spaceOf(id: string): IAutoMovieBuiltSpace {
    return spaces.get(id) ?? requireBuiltSpace(environment, id);
  }
  spaceOf(props.from.space);
  spaceOf(props.to.space);

  const dimensions: IAutoMovieBuiltRouteDimensionError[] =
    checkBuiltRouteDimensions(environment.id, props);
  if (dimensions.length > 0)
    return { success: false, value: null, errors: dimensions };

  const radius: number = props.radius;
  const connectors: IAutoMovieBuiltConnector[] = [
    ...environment.connectors,
  ].sort((a: IAutoMovieBuiltConnector, b: IAutoMovieBuiltConnector): number =>
    compareCodeUnits(a.id, b.id),
  );
  const geometry: IConnectorGeometry[] = connectors.map((connector) => ({
    connector,
    spaces: connectorStops(connector),
    lengths: cumulativeLengths(connector.route),
  }));
  const floorsOf: (space: string) => ISpaceFloors = floorReader(
    environment,
    geometry,
    props,
    spaceOf,
  );
  const start: IPlacedEnd = placeEnd(floorsOf, "from", props.from, props);
  const goal: IPlacedEnd = placeEnd(floorsOf, "to", props.to, props);
  if (!("node" in start))
    return {
      success: false,
      value: null,
      errors: "node" in goal ? [start] : [start, goal],
    };
  const first: IRouteNode = start.node;
  const last: IRouteNode | null = "node" in goal ? goal.node : null;

  const faults: IStopFault[] = [];
  const stops: IRouteNode[] = [];
  for (const route of geometry)
    if (open(route.connector, props.at))
      stops.push(...connectorNodes(route, floorsOf, faults));
  const nodes: IRouteNode[] = last === null ? [first, ...stops] : [first, last, ...stops];
  nodes.forEach((node: IRouteNode, place: number): void => {
    node.place = place;
  });
  const floors: IBuiltRouteFloor[] = [];
  const connectorsSeen: IAutoMovieBuiltConnector[] = [];
  const byFloor: IRouteNode[][] = [];
  const byConnector: IRouteNode[][] = [];
  for (const node of [...nodes].sort((a: IRouteNode, b: IRouteNode): number =>
    compareCodeUnits(a.key, b.key),
  )) {
    node.floorGroup = floors.indexOf(node.floor);
    if (node.floorGroup < 0) {
      node.floorGroup = floors.push(node.floor) - 1;
      byFloor.push([]);
    }
    byFloor[node.floorGroup]!.push(node);
    if (node.stop !== null) {
      node.connectorGroup = connectorsSeen.indexOf(node.stop.connector);
      if (node.connectorGroup < 0) {
        node.connectorGroup = connectorsSeen.push(node.stop.connector) - 1;
        byConnector.push([]);
      }
      byConnector[node.connectorGroup]!.push(node);
    }
  }

  const cost: number[] = nodes.map((): number => Infinity);
  cost[first.place] = 0;
  const back: (IRouteStep | undefined)[] = [];
  const settled: boolean[] = nodes.map((): boolean => false);
  const heap: IBinaryMinHeap<IRouteEntry> = createBinaryMinHeap(
    (a: IRouteEntry, b: IRouteEntry): boolean =>
      a.cost < b.cost || (a.cost === b.cost && a.node.key < b.node.key),
  );
  /**
   * Offer a node a cost through one step, keeping only a strictly cheaper one.
   */
  function relax(node: IRouteNode, reach: number, step: IRouteStep): void {
    if (reach >= cost[node.place]!) return;
    cost[node.place] = reach;
    back[node.place] = step;
    heap.push({ node, cost: reach });
  }
  heap.push({ node: first, cost: 0 });
  while (heap.size() > 0) {
    const entry: IRouteEntry = heap.pop();
    const node: IRouteNode = entry.node;
    if (settled[node.place]) continue;
    settled[node.place] = true;
    if (node === last)
      return {
        success: true,
        value: { type: "complete", route: realizeRoute(first, node, back, props.tolerance, radius) },
      };
    for (const next of byFloor[node.floorGroup]!) {
      if (next === node || settled[next.place]) continue;
      const path: IAutoMovieVector3[] | null = builtRouteFloorSearch(
        node.floor,
        node.point,
        next.point,
      );
      if (path === null) continue;
      relax(next, entry.cost + planLength(path), {
        from: node,
        leg: { type: "floor", floor: node.floor, path },
      });
    }
    if (node.stop === null) continue;
    const here: IRouteStop = node.stop;
    for (const next of byConnector[node.connectorGroup]!) {
      if (next === node || settled[next.place]) continue;
      const there: IRouteStop = next.stop!;
      if (!permits(here.connector, here.index, there.index)) continue;
      const span: IConnectorSpan = connectorSpan(here, there);
      if (span.width < 2 * radius || span.clearHeight < props.height) continue;
      relax(
        next,
        entry.cost +
          spatialDistance(
            liftBuiltRouteFloorPoint(node.floor, node.point),
            here.point,
          ) +
          span.length +
          spatialDistance(
            there.point,
            liftBuiltRouteFloorPoint(next.floor, next.point),
          ),
        { from: node, leg: { type: "connector", from: node, to: next, span } },
      );
    }
  }
  const errors: IAutoMovieBuiltRoute.IError[] = [
    "node" in goal
      ? unreachable(environment, props, connectors, nodes, settled, goal.node, faults)
      : goal,
  ];
  const startPoint: IAutoMovieVector3 = liftBuiltRouteFloorPoint(first.floor, first.point);
  const target: IAutoMovieVector3 = planPlan(props.to.point);
  const groundedGoal: IAutoMovieVector3 | null = last === null
    ? null
    : liftBuiltRouteFloorPoint(last.floor, last.point);
  const remaining = (point: IAutoMovieVector3): number =>
    groundedGoal === null ? horizontalDistance(point, target) : spatialDistance(point, groundedGoal);
  let distance: number = remaining(startPoint);
  if (!(distance > 0 && distance < Infinity))
    return { success: false, value: { type: "unavailable", origin: startPoint }, errors };
  let end: IRouteNode = first;
  let finalLeg: IRouteStep["leg"] | undefined;
  for (const node of nodes) {
    if (!settled[node.place]) continue;
    const path: IAutoMovieVector3[] = builtRouteFloorApproach(node.floor, node.point, target);
    const endpoint: IAutoMovieVector3 = liftBuiltRouteFloorPoint(node.floor, path[path.length - 1]!);
    const reach: number = remaining(endpoint);
    if (reach >= distance) continue;
    end = node;
    finalLeg = { type: "floor", floor: node.floor, path };
    distance = reach;
  }
  const route: IAutoMovieBuiltRoute.IRoute = realizeRoute(first, end, back, props.tolerance, radius, finalLeg, startPoint);
  return {
    success: false,
    value: route.length > 0
      ? { type: "partial", route }
      : { type: "unavailable", origin: startPoint },
    errors,
  };
}

/** Realize both complete and partial routes with the usual clearance simplification. */
function realizeRoute(
  start: IRouteNode,
  end: IRouteNode,
  back: readonly (IRouteStep | undefined)[],
  tolerance: number,
  radius: number,
  finalLeg?: IRouteStep["leg"],
  startPoint?: IAutoMovieVector3,
): IAutoMovieBuiltRoute.IRoute {
  const steps: IRouteStep["leg"][] = finalLeg === undefined ? [] : [finalLeg];
  for (let node: IRouteNode = end; node !== start; ) {
    const step: IRouteStep = back[node.place]!;
    steps.push(step.leg);
    node = step.from;
  }
  const legs: IAutoMovieBuiltRoute.ILeg[] = steps
    .reverse()
    .map(
      (leg: IRouteStep["leg"]): IAutoMovieBuiltRoute.ILeg =>
        realizeLeg(leg, tolerance, radius),
    )
    .filter(
      (leg: IAutoMovieBuiltRoute.ILeg): boolean => leg.waypoints.length >= 2,
    );
  const waypoints: IAutoMovieVector3[] = [];
  for (const leg of legs)
    for (const point of leg.waypoints)
      if (
        waypoints.length === 0 ||
        !equals(waypoints[waypoints.length - 1]!, point)
      )
        waypoints.push(point);
  if (waypoints.length === 0)
    waypoints.push(startPoint ?? liftBuiltRouteFloorPoint(start.floor, start.point));
  let length: number = 0;
  for (let index: number = 1; index < waypoints.length; ++index)
    length += spatialDistance(waypoints[index - 1]!, waypoints[index]!);
  return { waypoints, legs, length };
}
