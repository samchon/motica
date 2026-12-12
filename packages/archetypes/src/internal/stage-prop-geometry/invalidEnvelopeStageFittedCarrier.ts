import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";

/**
 * Describe a padded display with no compatible fitting envelope.
 */
export function invalidEnvelopeStageFittedCarrier(
  displayId: string | undefined,
): IAutoMovieArchetypeError {
  return createArchetypeError({
    kind: "parameter",
    archetype: "stageFittedCarrier",
    axis: "display",
    value: displayId,
    feasible: null,
    reason:
      "a carrier needs a separate display with an admitted padded shaft, cap and crossguard envelope",
    fix: "supply an admitted createStageTwoHandedSwordProp output",
  });
}
