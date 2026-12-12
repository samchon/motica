import { AutoMovieEngineCollision } from "@automovie/engine";
import type {
  IAutoMoviePlacedContinuity,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { IObservation } from "./IObservation";

/**
 * The record's transform when it is present and passes the canonical transform
 * admission, else undefined.
 */
export function admittedObservation(
  observation: IObservation | null | undefined,
  path: string,
): IAutoMovieTransform | undefined {
  if (observation?.kind !== "present") return undefined;
  const result: IAutoMoviePlacedContinuity.IResult =
    AutoMovieEngineCollision.measurePlacedContinuity({
      kind: "transform",
      path,
      observation,
    });
  return result.success && result.value.type === "checked" && result.value.violations.length === 0
    ? observation.transform
    : undefined;
}
