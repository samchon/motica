import {
  IAutoMovieBuildingUnit,
  IAutoMovieBuiltElement,
  type IAutoMovieConstraintError,
  IAutoMovieSubjectBox,
  IAutoMovieSubjectDescription,
  type IAutoMovieBuiltEnvironment,
} from "@automovie/interface";

import { instanceSetPlacementBounds } from "../built-placement/instanceSetPlacementBounds";
import { builtSpaceSubtree } from "../built-space-volume/builtSpaceSubtree";
import { elementSubtree } from "../built-topology/elementSubtree";
import { unionSubjectBoxes } from "../shot-framing/unionSubjectBoxes";
import { address } from "./address";
import { memberSummary } from "./memberSummary";

export function describeBuilding(
  environment: IAutoMovieBuiltEnvironment,
  building: IAutoMovieBuildingUnit,
  boxes: readonly (readonly IAutoMovieSubjectBox[] | undefined)[],
  revision: string,
  memberOffset: number,
): IAutoMovieSubjectDescription {
  const content: IAutoMovieSubjectBox[] = [];
  for (const id of elementSubtree(
    environment.elements,
    [building.element],
  ))
    for (const box of boxes[
      environment.elements.findIndex(
        (element: IAutoMovieBuiltElement): boolean => element.id === id,
      )
    ] ?? [])
      content.push(box);
  const rooms: string[] = builtSpaceSubtree(environment.spaces, building.space);
  const findings: IAutoMovieConstraintError[] = [];
  for (const [index, population] of (environment.populations ?? []).entries()) {
    if (!rooms.includes(population.space)) continue;
    const bounds = instanceSetPlacementBounds(
      population.set,
      population.prototypeBounds,
      `$input.populations[${index}]`,
    );
    if (bounds.success) content.push(bounds.value);
    else findings.push(...bounds.errors);
    findings.push(...(bounds.warnings ?? []));
  }
  const subjectAddress: string = address(
    "building",
    environment.id,
    building.id,
  );
  return {
    version: 1,
    revision,
    id: subjectAddress,
    kind: "building",
    semanticKind: "building",
    name: building.id,
    prototype: null,
    placement: subjectAddress,
    owner: null,
    model: null,
    space: null,
    transform: null,
    bounds: {
      declared: null,
      content: unionSubjectBoxes(content),
      coordinateSpace: "world",
    },
    materials: [],
    ...(findings.length > 0 ? { findings } : {}),
    members: memberSummary(
      [
        address("element", `${environment.id}/${building.element}`),
        address("space", environment.id, building.space),
      ],
      memberOffset,
    ),
  };
}
