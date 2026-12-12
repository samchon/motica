import {
  IAutoMovieGeometryResult,
  type IAutoMovieGeometryError,
  type IAutoMovieResult,
  type IAutoMovieGeometryActorReader,
  type IAutoMovieGeometryMeasurementInput,
  type IAutoMovieGeometryQueryPose,
} from "@automovie/interface";

import { createGeometryActorReader } from "./createGeometryActorReader";

/**
 * Summarize an actor's sampled or held pose at shot-local seconds, reporting
 * world root position, joint count and motion-held status.
 */
export function measureGeometryPose(
  props: IAutoMovieGeometryMeasurementInput,
  request: IAutoMovieGeometryQueryPose,
): IAutoMovieResult<IAutoMovieGeometryResult, IAutoMovieGeometryError, null> {
  const reader: IAutoMovieGeometryActorReader = createGeometryActorReader(
    props.compiled,
  );

  const sampled: ReturnType<ReturnType<typeof reader.preparePose>> = reader.preparePose(
    request.actor,
    request.shot,
  )(request.time);
  if (!sampled.success) return sampled;

  return {
    success: true,
    value: {
      kind: "measurement",
      values: sampled.value,
    },
  };
}
