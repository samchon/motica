import {
  IAutoMovieGeometryResult,
  type IAutoMovieGeometryError,
  type IAutoMovieResult,
  type IAutoMovieGeometryActorReader,
  type IAutoMovieGeometryMeasurementInput,
  type IAutoMovieGeometryQueryDistance,
} from "@automovie/interface";

import { refuseGeometry } from "./geometry-result/refuseGeometry";
import { AutoMovieEngineVector3 } from "../math/AutoMovieEngineVector3";
import { createGeometryActorReader } from "./createGeometryActorReader";

/**
 * Measure Euclidean distance in world metres between point, landmark or
 * actor/bone selectors.
 */
export function measureGeometryDistance(
  props: IAutoMovieGeometryMeasurementInput,
  request: IAutoMovieGeometryQueryDistance,
): IAutoMovieResult<IAutoMovieGeometryResult, IAutoMovieGeometryError, null> {
  const reader: IAutoMovieGeometryActorReader = createGeometryActorReader(
    props.compiled,
  );

  if (request.time !== undefined && request.time < 0)
    return refuseGeometry("measurement",
      `Distance sample time ${request.time} is invalid. Choose a non-negative shot time.`,
      { path: "$input.request.time", value: request.time },
    );

  const t: number = request.time ?? 0;

  const sampled = reader.prepareSelectorPair(
    request.from,
    request.to,
    props.design.world,
    request.shot,
  )(t);
  if (!sampled.success) return sampled;
  const [left, right] = sampled.value;

  return {
    success: true,
    value: {
      kind: "distance",
      meters: AutoMovieEngineVector3.length(
        AutoMovieEngineVector3.subtract(left, right),
      ),
    },
  };
}
