import type {
  IAutoMovieBuildingUnit,
  IAutoMovieBuiltBoundary,
  IAutoMovieBuiltEnvironment,
  IAutoMovieBuiltOpening,
} from "@automovie/interface";

import { compareCodeUnits } from "../text-order/compareCodeUnits";
import type { IClaim } from "./IClaim";
import { buildingOwner } from "./buildingOwner";

/*
 * Claims for one built environment's buildings, spaces, and drawables.
 */
export function environmentClaims(
  environment: IAutoMovieBuiltEnvironment,
  owned: Set<string>,
): IClaim[] {
  const scope: string = environment.id;
  const buildingOfElement: Map<string, string> = new Map();
  const buildingOfSpace: Map<string, string> = new Map();
  for (const building of environment.buildings) {
    buildingOfElement.set(building.element, building.id);
    buildingOfSpace.set(building.space, building.id);
  }
  // The tightest declared container of an element: the opening it fills, else
  // the boundary it realizes, else its parent element, else its building unit.
  // Ties inside one layer break on the ascending owner id so the chain is a
  // property of the design and not of declaration order.
  const boundaryOfElement: Map<string, string> = new Map<string, string>();
  for (const boundary of [...environment.boundaries].sort(
    (left: IAutoMovieBuiltBoundary, right: IAutoMovieBuiltBoundary): number =>
      compareCodeUnits(left.id, right.id),
  ))
    for (const element of boundary.elements)
      if (!boundaryOfElement.has(element))
        boundaryOfElement.set(element, boundary.id);
  const openingOfElement: Map<string, string> = new Map<string, string>();
  for (const opening of [...environment.openings].sort(
    (left: IAutoMovieBuiltOpening, right: IAutoMovieBuiltOpening): number =>
      compareCodeUnits(left.id, right.id),
  ))
    if (opening.fill !== null && !openingOfElement.has(opening.fill))
      openingOfElement.set(opening.fill, opening.id);

  const claims: IClaim[] = environment.buildings.map(
    (building: IAutoMovieBuildingUnit): IClaim => ({
      id: `building:${scope}/${building.id}`,
      kind: "building",
      label: null,
      owner: null,
      nodes: [],
      slot: null,
    }),
  );
  for (const space of environment.spaces)
    claims.push({
      id: `space:${scope}/${space.id}`,
      kind: "space",
      label: space.kind,
      owner:
        space.parent !== null
          ? `space:${scope}/${space.parent}`
          : buildingOwner(scope, buildingOfSpace.get(space.id)),
      nodes: [],
      slot: null,
    });
  for (const boundary of environment.boundaries)
    claims.push({
      id: `boundary:${scope}/${boundary.id}`,
      kind: "boundary",
      label: boundary.kind,
      owner:
        boundary.spaces.length === 0
          ? null
          : `space:${scope}/${boundary.spaces[0]!}`,
      nodes: [],
      slot: null,
    });
  for (const opening of environment.openings)
    claims.push({
      id: `opening:${scope}/${opening.id}`,
      kind: "opening",
      label: opening.kind,
      owner: `boundary:${scope}/${opening.boundary}`,
      nodes: [],
      slot: null,
    });
  for (const element of environment.elements) {
    const node: string = `${scope}/${element.id}`;
    if (element.model !== null) owned.add(node);
    const opening: string | undefined = openingOfElement.get(element.id);
    const boundary: string | undefined = boundaryOfElement.get(element.id);
    claims.push({
      id: `element:${scope}/${element.id}`,
      kind: "element",
      label: element.kind,
      owner:
        opening !== undefined
          ? `opening:${scope}/${opening}`
          : boundary !== undefined
            ? `boundary:${scope}/${boundary}`
            : element.parent !== null
              ? `element:${scope}/${element.parent}`
              : buildingOwner(scope, buildingOfElement.get(element.id)),
      nodes: element.model !== null ? [node] : [],
      slot: null,
    });
  }
  return claims;
}
