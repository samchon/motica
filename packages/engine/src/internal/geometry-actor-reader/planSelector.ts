import type {
  IAutoMovieCompiledShotSource,
  IAutoMovieGeometryError,
  IAutoMovieGeometrySelector,
  IAutoMovieResult,
  IAutoMovieWorldDesign,
} from "@automovie/interface";

import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { ISelectorPlan } from "./ISelectorPlan";
import type { IShotObjects } from "./IShotObjects";
import { findCompiledActor } from "./findCompiledActor";
import { nodeTransformKeys } from "./nodeTransformKeys";
import { prepareActorSelector } from "./prepareActorSelector";
import { prepareActorSpatial } from "./prepareActorSpatial";
import { prepareShotObjects } from "./prepareShotObjects";

/**
 * Resolve a point, landmark or actor selector and name the node channels it
 * reads and report missing landmarks or actors.
 */
export function planSelector(
  selector: IAutoMovieGeometrySelector,
  world: Pick<IAutoMovieWorldDesign, "landmarks"> | null,
  shots: ReadonlyMap<string, IAutoMovieCompiledShotSource>,
  shot: string | undefined,
  objectsOf: (compiled: IAutoMovieCompiledShotSource) => IShotObjects = prepareShotObjects,
): IAutoMovieResult<ISelectorPlan, IAutoMovieGeometryError, null> {
  if (selector.kind === "point")
    return { success: true, value: { keys: [], bind: () => () => ({ success: true, value: selector.position }) } };
  if (selector.kind === "landmark") {
    const landmark: IAutoMovieWorldDesign["landmarks"][number] | undefined =
      world?.landmarks.find(
        (item: IAutoMovieWorldDesign["landmarks"][number]): boolean =>
          item.id === selector.landmark,
      );
    if (landmark === undefined)
      return refuseGeometry("measurement",
        `Landmark "${selector.landmark}" does not exist. Inspect current world landmarks.`,
        { path: "$input.selector.landmark", value: selector.landmark },
      );
    return { success: true, value: { keys: [], bind: () => () => ({ success: true, value: landmark.position }) } };
  }
  const found = findCompiledActor(
    shots,
    selector.actor,
    shot,
  );
  if (!found.success) return found;
  const actor = found.value;
  return {
    success: true,
    value: {
      objects: objectsOf(actor.compiled),
      keys: nodeTransformKeys(actor.node.id),
      bind: (slots) => {
        const read = prepareActorSpatial(actor, slots).sample;
        const point = prepareActorSelector(selector, actor);
        return (t, row) => {
          const spatial = read(t, row);
          return spatial.success ? point(spatial.value) : spatial;
        };
      },
    },
  };
}
