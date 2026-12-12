import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";

/** The refusal for a part whose surface its producer did not declare. */
export function undeclaredFrictionArchetype(
  archetype: string,
  owner: string,
  part: string,
  surfaces: Readonly<Record<string, unknown>>,
): IAutoMovieArchetypeError {
  return createArchetypeError({
    kind: "parameter",
    archetype,
    axis: "surface",
    value: part,
    feasible: { kind: "alternatives", values: Object.keys(surfaces) },
    reason: `${owner} declares no surface for its part "${part}"`,
    fix: "name a part whose surface the producer declares",
  });
}
