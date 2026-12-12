import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieMotionError,
  IAutoMovieMotionHumanPrecisionDeck,
  IAutoMoviePhysicalSegment,
  IAutoMoviePhysicalShape,
  IAutoMovieResult,
  IAutoMovieVector3,
} from "@automovie/interface";

import { refuseHumanMotion } from "../../human-refusal-diagnostics/refuseHumanMotion";

/**
 * The tilt, radians, at which a standing pin's centre of mass passes over the
 * rim of its base.
 */
export function tipOver(
  pin: IAutoMovieMotionHumanPrecisionDeck.IRigid,
  axis: string,
): IAutoMovieResult<number, IAutoMovieMotionError, null> {
  const segment: IAutoMoviePhysicalSegment | undefined = pin.profile.segments[0];
  if (segment === undefined) return refuse();
  const points: IAutoMovieVector3[] = segment.shapes.flatMap(
    (shape: IAutoMoviePhysicalShape): IAutoMovieVector3[] =>
      shape.kind === "hull"
        ? shape.points.map((point: IAutoMovieVector3): IAutoMovieVector3 =>
            AutoMovieEngineVector3.add(
              shape.transform.position,
              AutoMovieEngineQuaternion.rotateVector(
                shape.transform.rotation,
                point,
              ),
            ),
          )
        : [],
  );
  if (points.length === 0) return refuse();
  const base: number = Math.min(
    ...points.map((point: IAutoMovieVector3): number => point.y),
  );
  const reach: number = Math.max(
    ...points
      .filter((point: IAutoMovieVector3): boolean => point.y - base < 1e-6)
      .map((point: IAutoMovieVector3): number => Math.hypot(point.x, point.z)),
  );
  const height: number = segment.centerOfMass.y - base;
  if (reach <= 0 || height <= 0) return refuse();
  return { success: true, value: Math.atan2(reach, height) };

  function refuse(): IAutoMovieResult.IFailure<null, IAutoMovieMotionError> {
    return refuseHumanMotion({
      kind: "parameter",
      axis,
      value: pin.id,
      reason: `Bowling pin ${pin.id} needs a hull base below its centre of mass`,
      fix: "Give the pin a nonzero hull base under its centre of mass.",
    });
  }
}
