import type { IAutoMovieArchetypeError } from "@automovie/interface";

import { createArchetypeError } from "../seeded-parameters/createArchetypeError";

/**
 * Refuse a stance response.
 * @param archetype The refusing archetype's ID.
 * @param axis The refused parameter.
 * @param value Its refused value.
 * @param reason Why it is refused.
 * @returns The stance's original finding.
 */
export function refuseEquineStanceArchetype(
  archetype: string,
  axis: string,
  value: unknown,
  reason: string,
): IAutoMovieArchetypeError {
  return createArchetypeError({
    kind: "parameter",
    archetype,
    axis,
    path: `$input.${axis}`,
    value,
    feasible: null,
    reason,
    fix: "Ask for the response at a halt, with positive entry and exit, not overlapping another, and within the rig's reach.",
  });
}
