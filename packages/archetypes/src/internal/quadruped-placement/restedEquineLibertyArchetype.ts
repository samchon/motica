import type { IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetypeEquineLibertyCue } from "../../animals/AutoMovieArchetypeEquineLibertyCue";
import type { AutoMovieArchetypeQuadrupedRestPlan } from "../../animals/AutoMovieArchetypeQuadrupedRestPlan";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { admitQuadrupedCarriage } from "./admitQuadrupedCarriage";
import { admitQuadrupedRecord } from "./admitQuadrupedRecord";

/**
 * A shared rest's parameters at a placement: the authored rest with the horse's
 * own carriers and the floor under the placement.
 */
export function restedEquineLibertyArchetype<Id extends string, D extends string>(
  animal: AutoMovieArchetype<Id, D>,
  placement: IAutoMovieTransform,
  rest: AutoMovieArchetypeEquineLibertyCue.Rest,
): AutoMovieArchetype.IAdmission<AutoMovieArchetypeQuadrupedRestPlan.IParams> {
  const record = admitQuadrupedRecord(animal);
  if (!record.success) return record;
  const carriers = admitQuadrupedCarriage(animal, record.value.species);
  if (!carriers.success) return carriers;
  return {
    success: true,
    value: {
      ...rest,
      floorY: -placement.translation.y,
      parts: carriers.value.parts,
      contacts: carriers.value.contacts,
    },
  };
}
