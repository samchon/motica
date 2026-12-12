import type {
  IAutoMovieCompiledShotSource,
  IAutoMovieGeometryError,
  IAutoMovieResult,
  IAutoMovieTransform,
  IAutoMovieVector3,
} from "@automovie/interface";

import { prepareSampleRoot } from "../keyframes/motion-sampling/prepareSampleRoot";
import { refuseGeometry } from "../geometry-result/refuseGeometry";
import type { IObjectRows } from "./IObjectRows";
import type { ObjectRowReader } from "./ObjectRowReader";
import { actorPosition } from "./actorPosition";
import { memoizeObjectRow } from "./memoizeObjectRow";
import { nodeTransformKeys } from "./nodeTransformKeys";
import { prepareActorSample } from "./prepareActorSample";
import { prepareObjectRows } from "./prepareObjectRows";
import { prepareShotObjects } from "./prepareShotObjects";
import { requireModel } from "./requireModel";

/**
 * Bind the root positions of several actors in one shot, projecting only their
 * node channels once per time. A missing actor refuses when read.
 */
export function preparePositions(
  compiled: IAutoMovieCompiledShotSource,
  actors: readonly string[],
): (t: number) => IAutoMovieResult<IAutoMovieVector3[], IAutoMovieGeometryError, null> {
  if (actors.length === 0) return () => ({ success: true, value: [] });
  const rows: IObjectRows = prepareObjectRows(
    prepareShotObjects(compiled),
    actors.map(nodeTransformKeys),
  );
  const reads = actors.map((actor: string, index: number) => {
        const node = compiled.scene.nodes.find((item) => item.id === actor);
        if (node === undefined) {
          const failure = refuseGeometry("measurement",
            `Actor "${actor}" does not exist in shot "${compiled.shot.id}" in current compiled scenes. Compile the owning shot or correct the selector.`,
            { path: `$input.actors[${index}]`, value: actor },
          );
          return () => failure;
        }
        return prepareActorSample(
          requireModel(compiled, node),
          rows.slots[index]!,
          prepareSampleRoot,
          (): IAutoMovieTransform | null => node.pose?.root ?? null,
          actorPosition,
        ).sample;
  });
  return (t: number) => {
    const row: ObjectRowReader = memoizeObjectRow(rows.read, t);
    const points: IAutoMovieVector3[] = [];
    for (const read of reads) {
      const point = read(t, row);
      if (!point.success) return point;
      points.push(point.value);
    }
    return { success: true, value: points };
  };
}
