import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Report a towing refusal with the coupling id and corrective guidance. */
export function refuseTowingArchetypeTowing(
  archetype: string,
  coupling: string,
  axis: string,
  reason: string,
): IAutoMovieResult.IFailure<null, IAutoMovieArchetypeError> {
  return refusedArchetypeConstruction([createArchetypeError({
    kind: "parameter",
    archetype,
    axis,
    value: coupling,
    feasible: null,
    reason,
    fix: "Supply compatible producer towing geometry and a reachable hitch without lifting its grounded supports.",
  })]);
}
