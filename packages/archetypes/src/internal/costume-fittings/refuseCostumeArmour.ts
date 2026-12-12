import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";

/**
 * Produce the assembly refusal with its offending option.
 */
export function refuseCostumeArmour(
  axis: string,
  value: unknown,
  fix: string,
): IAutoMovieArchetypeError {
  return createArchetypeError({
    kind: "parameter",
    archetype: "costumeArmour",
    axis,
    path: `$input.${axis}`,
    value,
    feasible: null,
    reason: "the selected costume pieces cannot be assembled for this wearer",
    fix,
  });
}
