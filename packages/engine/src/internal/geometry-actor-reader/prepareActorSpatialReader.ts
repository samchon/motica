import type { IAutoMovieGeometryActorReader, IAutoMovieGeometryError, IAutoMovieResult } from "@automovie/interface";

import type { IObjectRows } from "./IObjectRows";
import type { IPreparedActorSample } from "./IPreparedActorSample";
import { nodeTransformKeys } from "./nodeTransformKeys";
import { prepareActorSpatial } from "./prepareActorSpatial";
import { prepareObjectRows } from "./prepareObjectRows";
import { prepareShotObjects } from "./prepareShotObjects";

/** Bind one actor's spatial reader over only its own node channels. */
export function prepareActorSpatialReader(
  actor: IAutoMovieGeometryActorReader.ICompiledActor,
): {
  sample: (t: number) => IAutoMovieResult<IAutoMovieGeometryActorReader.ISpatialSample, IAutoMovieGeometryError, null>;
  held: boolean;
} {
  const rows: IObjectRows = prepareObjectRows(
    prepareShotObjects(actor.compiled),
    [nodeTransformKeys(actor.node.id)],
  );
  const spatial: IPreparedActorSample<IAutoMovieGeometryActorReader.ISpatialSample> =
    prepareActorSpatial(actor, rows.slots[0]!);
  return {
    sample: (t) => spatial.sample(t, rows.read),
    held: spatial.held,
  };
}
