import { AutoMovieEngineCollision } from "@automovie/engine";
import type {
  IAutoMoviePlacedContinuity,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IPlacedObligation } from "./IPlacedObligation";
import { checked } from "./checked";

/**
 * Measure a transform, step or custody rule, witnessing a failed continuous
 * step with its incoming point, film interval and measured motion.
 */
export function measureContinuity(
  input: IAutoMoviePlacedContinuity.IProps,
): IPlacedObligation {
  const result: IAutoMoviePlacedContinuity.IResult =
    AutoMovieEngineCollision.measurePlacedContinuity(input);
  const measured = result.value;
  if (measured.type === "unsupported")
    return {
      success: false,
      type: "unsupported",
      reason:
        "An authoritative source transform, endpoint or holder was unavailable.",
    };
  if (measured.type === "excluded")
    return {
      success: false,
      type: "excluded",
      reason: "The source declared a cut or intentional discontinuity.",
    };
  if (
    measured.violations.length === 0 ||
    input.kind !== "step" ||
    measured.motion === undefined ||
    input.before === undefined ||
    input.after === undefined
  )
    return checked(measured.violations);
  const point: IAutoMovieVector3 = input.after.transform.translation;
  return {
    success: true,
    violations: measured.violations,
    witness: {
      point: { x: point.x, y: point.y, z: point.z },
      time: { filmTime: input.after.seconds },
      interval: { start: input.before.seconds, end: input.after.seconds },
      measurements: [
        {
          name: "distance",
          value: measured.motion.distance,
          unit: "m",
          ...(input.maxDistance === undefined
            ? {}
            : { limit: input.maxDistance }),
        },
        {
          name: "angle",
          value: measured.motion.angle,
          unit: "rad",
          ...(input.maxAngle === undefined ? {} : { limit: input.maxAngle }),
        },
      ],
    },
  };
}
