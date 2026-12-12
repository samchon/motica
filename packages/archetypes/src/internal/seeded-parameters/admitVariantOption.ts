import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { createArchetypeError } from "./createArchetypeError";

/**
 * A saved value narrowed to the alternatives one variant makes.
 *
 * A saved record spans every variant of a producer family, so a value such as
 * a model is typed by the union of every variant's. The variant that is
 * selected declares its own alternatives; this returns the alternative the
 * value names, typed by them.
 *
 * @param archetype The producer's name.
 * @param axis The parameter's name.
 * @param value The saved value, or undefined when none was given.
 * @param alternatives The variant's own alternatives; none for a variant that
 *   has none.
 * @returns The admitted alternative or a finding for an unknown value.
 */
export function admitVariantOption<Value extends string, Narrow extends Value>(
  archetype: string,
  axis: string,
  value: Value | undefined,
  alternatives: readonly Narrow[],
): AutoMovieArchetype.IAdmission<Narrow | undefined> {
  if (value === undefined) return { success: true, value: undefined };
  const found: Narrow | undefined = alternatives.find(
    (alternative: Narrow): boolean => alternative === value,
  );
  if (found !== undefined) return { success: true, value: found };
  return { success: false, value: null, errors: [createArchetypeError({
    kind: "parameter",
    archetype,
    axis,
    value,
    feasible: { kind: "alternatives", values: alternatives },
    reason: `${axis} "${value}" is not one this variant makes`,
    fix: `set ${axis} to one of the listed values`,
  })] };
}
