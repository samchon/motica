import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";

/** Report a fitting dimension whose lower bound is excluded. */
export function refuseEquipmentLength(
  archetype: "halter" | "hobble",
  axis: string,
  value: number | undefined,
  minimum: number,
): IAutoMovieArchetypeError {
  return createArchetypeError({
    kind: "parameter",
    archetype,
    axis,
    value: value ?? null,
    feasible: { kind: "range", minimum, maximum: null, unit: "m", open: "minimum" },
    reason: `The ${axis} must be finite and greater than ${minimum} m.`,
    fix: `Set ${axis} to a length greater than ${minimum} m.`,
  });
}
