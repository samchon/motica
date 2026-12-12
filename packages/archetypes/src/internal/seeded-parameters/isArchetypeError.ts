import type { IAutoMovieArchetypeError } from "@automovie/interface";

/** Read an archetype finding carried out of an incomplete preparation. */
export function isArchetypeError(value: unknown): value is IAutoMovieArchetypeError {
  return typeof value === "object" && value !== null &&
    "domain" in value && value.domain === "archetype" &&
    "archetype" in value && typeof value.archetype === "string" &&
    "axis" in value && typeof value.axis === "string" &&
    "reason" in value && typeof value.reason === "string";
}
