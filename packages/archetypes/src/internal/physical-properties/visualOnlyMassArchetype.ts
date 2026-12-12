import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";

/** The refusal for the moment of a visual-only model. */
export function visualOnlyMassArchetype(archetype: string): IAutoMovieArchetypeError {
  return createArchetypeError({
    archetype,
    kind: "parameter",
    axis: "body",
    value: null,
    reason: "a visual-only model has no moment of inertia",
    fix: "select a model with physical mass properties",
  });
}
