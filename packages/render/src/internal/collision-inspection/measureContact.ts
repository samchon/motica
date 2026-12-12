import { AutoMovieEngineCollision } from "@automovie/engine";
import type {
  IAutoMovieInspectionDiagnostics,
  IAutoMoviePlacedContact,
  IAutoMovieVector3,
} from "@automovie/interface";

import type { IPlacedObligation } from "./IPlacedObligation";
import { checked } from "./checked";

/**
 * Measure a support or grip and witness it with the observed point and each
 * measure against its limit.
 */
export function measureContact(
  input: IAutoMoviePlacedContact.IProps,
): IPlacedObligation {
  const result: IAutoMoviePlacedContact.IResult =
    AutoMovieEngineCollision.measurePlacedContact(input);
  const measured = result.value;
  if (measured.type === "unsupported")
    return {
      success: false,
      type: "unsupported",
      reason:
        "The declared contact point, rigid frame or target was unavailable.",
    };
  const violations = measured.type === "measured"
    ? measured.violations
    : [...(result.success ? [] : result.errors), ...(result.warnings ?? [])];
  if (violations.length === 0) return checked(violations);
  const point: IAutoMovieVector3 | undefined =
    input.kind === "support"
      ? input.sample?.point
      : input.sample?.prop?.position;
  const witness: IAutoMovieInspectionDiagnostics.IWitness =
    point !== undefined && point !== null
      ? { point: { x: point.x, y: point.y, z: point.z } }
      : {};
  if (measured.type === "invalid")
    return { success: true, violations, witness };
  const measurements: IAutoMovieInspectionDiagnostics.IMeasurement[] =
    measured.kind === "support" && input.kind === "support"
      ? [
          { name: "gap", value: measured.gap, limit: input.maxGap, unit: "m" },
          { name: "slip", value: measured.slip, limit: input.maxSlip, unit: "m" },
        ]
      : measured.kind === "grip" && input.kind === "grip"
        ? [
            {
              name: "distance",
              value: measured.distance,
              limit: input.maxDistance,
              unit: "m",
            },
            {
              name: "angle",
              value: measured.angle,
              limit: input.maxAngle,
              unit: "rad",
            },
          ]
        : [];
  return {
    success: true,
    violations,
    witness: { ...witness, measurements },
  };
}
