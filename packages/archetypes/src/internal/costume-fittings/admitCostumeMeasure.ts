import type {
  IAutoMovieBodyMeasure,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeArmour } from "../../weapons/AutoMovieArchetypeArmour";
import { ARMOUR_MEASURE_FIELDS } from "./ARMOUR_MEASURE_FIELDS";

/**
 * Admit only the body's dimensions this kind uses, without inventing
 * anthropometric bands.
 */
export function admitCostumeMeasure(
  kind: AutoMovieArchetypeArmour.Kind,
  measure: Partial<IAutoMovieBodyMeasure>,
): IAutoMovieArchetypeError[] {
  const errors: IAutoMovieArchetypeError[] = [];
  for (const field of ARMOUR_MEASURE_FIELDS[kind]) {
    const value: number | undefined = measure[field];
    if (value === undefined || !Number.isFinite(value) || value <= 0)
      errors.push(createArchetypeError({
        kind: "parameter",
        archetype: "armour",
        axis: `measure.${field}`,
        value,
        feasible: null,
        reason: `${kind} needs a finite positive ${field} in metres`,
        fix: `supply the body's finite measured ${field} above zero`,
      }));
  }
  const shoulder: number | undefined = measure.shoulderHeight;
  const waist: number | undefined = measure.waistHeight;
  if (
    kind === "cuirass" &&
    shoulder !== undefined &&
    waist !== undefined &&
    Number.isFinite(shoulder) &&
    Number.isFinite(waist) &&
    shoulder > 0 &&
    waist > 0 &&
    shoulder <= waist
  )
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "armour",
      axis: "measure.shoulderHeight",
      value: shoulder,
      feasible: null,
      reason:
        "a cuirass needs the shoulders above the waist to have a positive height",
      fix: "supply canonical body heights with shoulderHeight above waistHeight",
    }));
  return errors;
}
