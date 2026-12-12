import type {
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltRoute,
  IAutoMovieBuiltSpace,
  IAutoMovieBuiltSurface,
  IAutoMovieSurface,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IBuiltRouteFloor } from "../built-route-floor/IBuiltRouteFloor";
import type { IBuiltRouteFloorBoundary } from "../built-route-floor/IBuiltRouteFloorBoundary";
import { holdsBuiltRouteFloorPoint } from "../built-route-floor/holdsBuiltRouteFloorPoint";
import {
  prepareBuiltRouteFloor,
} from "../built-route-floor/prepareBuiltRouteFloor";
import { prepareBuiltRouteFloorBoundary } from "../built-route-floor/prepareBuiltRouteFloorBoundary";
import {
  builtSpaceStatesVolume,
} from "../built-space-volume/builtSpaceStatesVolume";
import {
  prepareBuiltSpaceContainment,
} from "../built-space-volume/prepareBuiltSpaceContainment";
import { prepareSurfaceGround } from "../surface-ground/prepareSurfaceGround";
import { compareCodeUnits } from "../text-order/compareCodeUnits";
import type { IConnectorGeometry } from "./IConnectorGeometry";
import type { ISpaceFloors } from "./ISpaceFloors";
import { flights } from "./flights";

/**
 * The prepared walkable surfaces of each space, built on first use and taken
 * in surface-id order, each with the obstacles staged in its space and the
 * connector runs raised above it.
 */
export function floorReader(
  environment: IAutoMovieBuiltEnvironment,
  connectors: readonly IConnectorGeometry[],
  props: IAutoMovieBuiltRoute.IProps,
  spaceOf: (id: string) => IAutoMovieBuiltSpace,
): (space: string) => ISpaceFloors {
  const walkable = new Set(environment.walkable);
  const surfacesBySpace = new Map<string, IAutoMovieBuiltSurface[]>();
  for (const entry of environment.surfaces) {
    if (!walkable.has(entry.surface.id)) continue;
    const own = surfacesBySpace.get(entry.space);
    if (own === undefined) surfacesBySpace.set(entry.space, [entry]);
    else own.push(entry);
  }
  const obstaclesBySpace = new Map<string, (readonly IAutoMovieVector3[])[]>();
  for (const obstacle of props.obstacles ?? []) {
    const own = obstaclesBySpace.get(obstacle.space);
    if (own === undefined) obstaclesBySpace.set(obstacle.space, [obstacle.footprint]);
    else own.push(obstacle.footprint);
  }
  const connectorsBySpace = new Map<string, IConnectorGeometry[]>();
  for (const route of connectors)
    for (const space of new Set(route.spaces)) {
      const own = connectorsBySpace.get(space);
      if (own === undefined) connectorsBySpace.set(space, [route]);
      else own.push(route);
    }
  const prepared = new Map<string, ISpaceFloors>();
  return (space: string): ISpaceFloors => {
    const known: ISpaceFloors | undefined = prepared.get(space);
    if (known !== undefined) return known;
    const record: IAutoMovieBuiltSpace = spaceOf(space);
    const floors: ISpaceFloors = { available: [], later: [] };
    prepared.set(space, floors);
    const surfaces = surfacesBySpace.get(space);
    if (surfaces === undefined) return floors;
    let contains: ReturnType<typeof prepareBuiltSpaceContainment> | false | undefined;
    const obstacles: (readonly IAutoMovieVector3[])[] = obstaclesBySpace.get(space) ?? [];
    const serving: IConnectorGeometry[] = connectorsBySpace.get(space) ?? [];
    function raisedRuns(ground: (x: number, z: number) => number): IAutoMovieVector3[][] {
      return serving.flatMap(
        (route: IConnectorGeometry): IAutoMovieVector3[][] => flights(route, ground),
      );
    }
    for (const entry of surfaces
      .sort((a: IAutoMovieBuiltSurface, b: IAutoMovieBuiltSurface): number =>
        compareCodeUnits(a.surface.id, b.surface.id),
      )) {
      const surface: IAutoMovieSurface = entry.surface;
      const availableFrom: number = surface.availableStart ?? -Infinity;
      if (!(availableFrom <= props.at)) {
        let membership: Pick<IBuiltRouteFloor, "placeOuter" | "cuts"> | undefined;
        floors.later.push({
          surface: surface.id,
          availableFrom,
          holds(point: IAutoMovieVector3): boolean {
            if (membership === undefined) {
              const { placeOuter, cuts }: IBuiltRouteFloorBoundary =
                prepareBuiltRouteFloorBoundary({
                  surface,
                  obstacles,
                  flights: serving.length === 0 ? [] : raisedRuns(prepareSurfaceGround(surface)),
                });
              membership = { placeOuter, cuts };
            }
            return holdsBuiltRouteFloorPoint(membership, point);
          },
        });
        continue;
      }

      const containsPoint: ReturnType<typeof prepareBuiltSpaceContainment> | false =
        contains ??= builtSpaceStatesVolume(record) && prepareBuiltSpaceContainment(record);
      const ground: (x: number, z: number) => number =
        prepareSurfaceGround(surface);
      const floor: IBuiltRouteFloor = prepareBuiltRouteFloor({
        space,
        surface,
        ground,
        flights: raisedRuns(ground),
        obstacles,
        radius: props.radius,
        headroom: containsPoint
          ? (point: IAutoMovieVector3): boolean =>
              containsPoint({
                x: point.x,
                y: ground(point.x, point.z) + props.height,
                z: point.z,
              })
          : (): boolean => true,
      });
      floors.available.push(floor);
    }
    return floors;
  };
}
