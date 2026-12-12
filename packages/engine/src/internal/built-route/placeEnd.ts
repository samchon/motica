import type {
  IAutoMovieBuiltRoute,
  IAutoMovieRouteError,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IBuiltRouteFloor } from "../built-route-floor/IBuiltRouteFloor";
import {
  holdsBuiltRouteFloorPoint,
} from "../built-route-floor/holdsBuiltRouteFloorPoint";
import {
  isBuiltRouteFloorPointClear,
} from "../built-route-floor/isBuiltRouteFloorPointClear";
import {
  readNearestBuiltRouteFloorEdge,
} from "../built-route-floor/readNearestBuiltRouteFloorEdge";
import type { ILaterFloor } from "./ILaterFloor";
import type { IPlacedEnd } from "./IPlacedEnd";
import type { ISpaceFloors } from "./ISpaceFloors";
import { earliest } from "./earliest";
import { metres } from "./metres";
import { planPlan } from "./planPlan";

/**
 * Stand an end on the first floor of its space, in surface-id order, where the
 * disc fits under enough headroom.
 */
export function placeEnd(
  floorsOf: (space: string) => ISpaceFloors,
  end: "from" | "to",
  given: IAutoMovieBuiltRoute.IEnd,
  props: IAutoMovieBuiltRoute.IProps,
): IPlacedEnd {
  const point: IAutoMovieVector3 = planPlan(given.point);
  const name: string = end === "from" ? "start" : "goal";
  function finding(): Pick<IAutoMovieRouteError, "domain" | "severity" | "path" | "value" | "location"> {
    return {
      domain: "route",
      severity: "error",
      path: `$input.${end}.point`,
      value: given.point,
      location: { point: given.point },
    };
  }
  const floors: ISpaceFloors = floorsOf(given.space);
  const holding: IBuiltRouteFloor[] = floors.available.filter(
    (floor: IBuiltRouteFloor): boolean =>
      holdsBuiltRouteFloorPoint(floor, point),
  );
  if (holding.length === 0) {
    const later: ILaterFloor | null = earliest(floors.later, point);
    if (later !== null)
      return {
        ...finding(),
        kind: "unavailable",
        end,
        space: given.space,
        surface: later.surface,
        availableFrom: later.availableFrom,
        expected: `A walkable surface available at second ${props.at}`,
        reason: `the ${name} (${metres(point.x)}, ${metres(point.z)}) in space "${given.space}" stands on surface "${later.surface}", which is not available until second ${later.availableFrom}, after the planned second ${props.at}`,
        fix: `plan the route at second ${later.availableFrom} or later, or move the ${name} onto a surface available at second ${props.at}`,
      };
    return {
      ...finding(),
      kind: "offFloor",
      end,
      space: given.space,
      expected: `A point on a walkable surface of "${given.space}"`,
      reason: `the ${name} (${metres(point.x)}, ${metres(point.z)}) lies on no walkable surface of space "${given.space}" or lies inside an obstacle or beneath a raised connector run`,
      fix: `move the ${name} onto a walkable surface of "${given.space}" and off every obstacle and raised run, or list the surface it stands on among the environment's walkable ids`,
    };
  }
  const clear: IBuiltRouteFloor[] = holding.filter(
    (candidate: IBuiltRouteFloor): boolean =>
      isBuiltRouteFloorPointClear(candidate, point),
  );
  if (clear.length === 0) {
    const clearance: number = Math.max(
      ...holding.map(
        (candidate: IBuiltRouteFloor): number =>
          readNearestBuiltRouteFloorEdge(candidate, point).distance,
      ),
    );
    return {
      ...finding(),
      kind: "cramped",
      end,
      space: given.space,
      clearance,
      expected: `Clearance of at least ${metres(props.radius)} m`,
      reason: `the ${name} (${metres(point.x)}, ${metres(point.z)}) in space "${given.space}" stands ${metres(clearance)} m from the nearest floor edge, hole or obstacle, inside the ${metres(props.radius)} m radius`,
      fix: `move the ${name} at least ${metres(props.radius)} m from every floor edge, hole and obstacle, or plan with a smaller radius`,
    };
  }
  const floor: IBuiltRouteFloor | undefined = clear.find(
    (candidate: IBuiltRouteFloor): boolean => candidate.headroom(point),
  );
  if (floor !== undefined)
    return { node: {
        key: end,
        floor,
        point,
        stop: null,
        place: -1,
        floorGroup: -1,
        connectorGroup: -1,
      } };
  return {
    ...finding(),
    kind: "lowHeadroom",
    end,
    space: given.space,
    expected: `Headroom of at least ${metres(props.height)} m`,
    reason: `the ${name} (${metres(point.x)}, ${metres(point.z)}) in space "${given.space}" stands where the space's volume does not reach ${metres(props.height)} m above the floor`,
    fix: `move the ${name} under a higher part of "${given.space}", raise the space's volume, or plan for a shorter mover`,
  };
}
