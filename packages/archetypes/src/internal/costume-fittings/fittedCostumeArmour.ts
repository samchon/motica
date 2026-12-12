import type { IAutoMovieArchetypeError, IAutoMovieBodyMeasure } from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { IAutoMovieArchetypeRecord } from "../../core/IAutoMovieArchetypeRecord";
import type { AutoMovieArchetypeArmour } from "../../weapons/AutoMovieArchetypeArmour";
import { ARMOUR_MEASURE_FIELDS } from "./ARMOUR_MEASURE_FIELDS";
import type { AssembleCostumeArmourModel } from "./AssembleCostumeArmourModel";
import { refuseCostumeArmour } from "./refuseCostumeArmour";

/**
 * The piece's record, once its shell is known to fit the wearer: fitted to the
 * wearer's own value of every measurement its kind reads.
 *
 * @param kind The piece's kind.
 * @param model The piece.
 * @param measure The wearer's measure.
 * @returns The fitted record or the fields that do not match the wearer.
 */
export function fittedCostumeArmour(
  kind: AutoMovieArchetypeArmour.Kind,
  model: AssembleCostumeArmourModel,
  measure: IAutoMovieBodyMeasure,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeArmour.IRecord> {
  const record: IAutoMovieArchetypeRecord | undefined = model.record;
  if (record?.kind !== "armour" || record.fitted === null)
    return { success: false, value: null, errors: [refuseCostumeArmour(
      "measure",
      model.id,
      "create the piece with the wearer's measure (`measure: body.measure`)",
    )] };
  const errors: IAutoMovieArchetypeError[] = [];
  for (const field of ARMOUR_MEASURE_FIELDS[kind])
    if (record.fitted[field] !== measure[field])
      errors.push(refuseCostumeArmour(
        `measure.${field}`,
        record.fitted[field],
        `create the piece with the wearer's ${field} (\`measure: body.measure\`)`,
      ));
  return errors.length === 0
    ? { success: true, value: record }
    : { success: false, value: null, errors };
}
