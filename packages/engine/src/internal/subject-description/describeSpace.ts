import {
  IAutoMovieSubjectDescription,
  type IAutoMovieBuiltEnvironment,
} from "@automovie/interface";

import { environmentSpaceContentBounds } from "../built-placement/environmentSpaceContentBounds";
import { enumerateConvexCellVertices } from "../built-space-volume/enumerateConvexCellVertices";
import { boundWorldPoints } from "../world-point-bounds/boundWorldPoints";
import { address } from "./address";
import { memberSummary } from "./memberSummary";

export function describeSpace(
  environment: IAutoMovieBuiltEnvironment,
  space: IAutoMovieBuiltEnvironment["spaces"][number],
  revision: string,
  memberOffset: number,
): IAutoMovieSubjectDescription {
  const subjectAddress: string = address("space", environment.id, space.id);
  const members: string[] = [];
  for (const child of environment.spaces)
    if (child.parent === space.id)
      members.push(address("space", environment.id, child.id));
  for (const element of environment.elements)
    if (element.space === space.id)
      members.push(
        address("element", `${environment.id}/${element.id}`),
      );
  for (const population of environment.populations ?? [])
    if (population.space === space.id)
      members.push(address("instance-set", population.set.id));
  const content = environmentSpaceContentBounds(environment, space.id);
  const findings = [
    ...(content.success ? [] : content.errors),
    ...(content.warnings ?? []),
  ];
  return {
    version: 1,
    revision,
    id: subjectAddress,
    kind: "space",
    semanticKind: space.kind,
    name: space.id,
    prototype: null,
    placement: subjectAddress,
    owner:
      space.parent === null
        ? null
        : address("space", environment.id, space.parent),
    model: null,
    space: null,
    transform: null,
    bounds: {
      declared: boundWorldPoints(
        space.shell !== undefined
          ? space.shell.vertices
          : space.cells.flatMap(enumerateConvexCellVertices),
      ),
      content: content.value,
      coordinateSpace: "world",
    },
    materials: [],
    members: memberSummary(members, memberOffset),
    ...(findings.length > 0 ? { findings } : {}),
  };
}
