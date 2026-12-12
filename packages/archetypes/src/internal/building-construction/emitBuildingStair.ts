import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineTransform,
} from "@automovie/engine";
import type {
  IAutoMovieBuiltEnvironment,
  IAutoMovieError,
  IAutoMovieResult,
  IAutoMovieSurface,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { placeContactPointRigidContactFrames } from "../articulated-placement/placeContactPointRigidContactFrames";
import type { IBuildingPlansStair } from "./IBuildingPlansStair";
import { createPassage } from "./createPassage";

/**
 * Add a planned interior stair to the building that owns its two cut slabs.
 */
export function emitBuildingStair(
  environment: IAutoMovieBuiltEnvironment,
  root: string,
  buildingFrame: IAutoMovieTransform,
  stair: IBuildingPlansStair,
): IAutoMovieResult<null, IAutoMovieError> {
  const key: string = `stairs/${stair.id}`;
  const makeStair = createPassage({
    kind: "stairs",
    from: "lower",
    to: "upper",
    width: stair.width,
    steps: stair.steps,
  });
  const result = makeStair({
    id: `${environment.id}/${key}`,
    seed: undefined,
    frame: AutoMovieEngineTransform.identity(),
    anchor: (name: string) => ({
      success: true,
      value: {
        ...AutoMovieEngineTransform.identity(),
        translation: stair.endpoints[name === "lower" ? 0 : 1],
      },
    }),
  });
  if (!result.success) return { ...result, value: null };
  const localSpan = result.value;
  environment.models.push(...(localSpan.models ?? []));
  const elements: string[] = [];
  for (const piece of localSpan.set ?? []) {
    const id: string = piece.node.slice(environment.id.length + 1);
    elements.push(id);
    environment.elements.push({
      id,
      kind: "stair",
      parent: root,
      transform: AutoMovieEngineTransform.of(
        piece.position,
        piece.rotation ?? AutoMovieEngineQuaternion.identity(),
      ),
      model: piece.model,
      space: stair.rooms[0],
    });
  }
  // Place a building-local tread or connector coordinate in the scene frame.
  const toWorld = (point: IAutoMovieVector3): IAutoMovieVector3 =>
    placeContactPointRigidContactFrames(buildingFrame, point);
  for (const space of localSpan.spaces ?? [])
    for (const surface of space.surfaces) {
      if (surface.anchor === undefined)
        throw new Error(
          `stair "${stair.id}" did not produce flat tread support`,
        );
      const support: IAutoMovieSurface = {
        ...surface,
        polygon: surface.polygon.map(toWorld),
        anchor: toWorld(surface.anchor),
      };
      environment.surfaces.push({ space: stair.rooms[0], surface: support });
      environment.walkable.push(support.id);
    }
  const [from, to] = stair.endpoints;
  environment.connectors.push({
    id: key,
    kind: "stair",
    from: stair.rooms[0],
    to: stair.rooms[1],
    bidirectional: true,
    width: stair.width,
    clearHeight: stair.clearHeight,
    route: [toWorld(from), toWorld(to)],
    steps: {
      count: stair.steps,
      rise: (to.y - from.y) / stair.steps,
      run: Math.hypot(to.x - from.x, to.z - from.z) / stair.steps,
    },
    elements,
  });
  return { success: true, value: null, warnings: result.warnings };
}
