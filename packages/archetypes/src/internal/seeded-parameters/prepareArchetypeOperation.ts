import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { isArchetypeError } from "./isArchetypeError";
import { refusedArchetypeConstruction } from "./refusedArchetypeConstruction";

/** Report a prepared value or its recoverable archetype finding. */
export function prepareArchetypeOperation<Value>(prepare: () => Value): AutoMovieArchetype.IAdmission<Value> {
  try {
    return { success: true, value: prepare() };
  } catch (error) {
    if (isArchetypeError(error)) return refusedArchetypeConstruction([error]);
    if (
      typeof error === "object" && error !== null &&
      "success" in error && error.success === false &&
      "errors" in error && Array.isArray(error.errors) &&
      error.errors.length !== 0 && error.errors.every(isArchetypeError)
    ) {
      const warnings = "warnings" in error && Array.isArray(error.warnings) &&
        error.warnings.every(isArchetypeError) ? error.warnings : undefined;
      return {
        success: false,
        value: null,
        errors: error.errors,
        ...(warnings === undefined ? {} : { warnings }),
      };
    }
    throw error;
  }
}
