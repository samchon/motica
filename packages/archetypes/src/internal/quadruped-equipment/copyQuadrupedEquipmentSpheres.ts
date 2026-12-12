import type { IAutoMovieArchetypeError, IAutoMovieResult } from "@automovie/interface";

import type { AutoMovieArchetypeQuadrupedEquipment } from "../../animals/AutoMovieArchetypeQuadrupedEquipment";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";

/** Copy valid body spheres and identify each unusable radius at its authored index. */
export function copyQuadrupedEquipmentSpheres(
  archetype: string,
  spheres: readonly AutoMovieArchetypeQuadrupedEquipment.ISphere[],
): IAutoMovieResult<AutoMovieArchetypeQuadrupedEquipment.ISphere[], IAutoMovieArchetypeError> {
  const value: AutoMovieArchetypeQuadrupedEquipment.ISphere[] = [];
  const errors: IAutoMovieArchetypeError[] = [];
  for (const [index, sphere] of spheres.entries()) {
    if (sphere.radius <= 0) {
      errors.push(createArchetypeError({
        kind: "parameter",
        archetype,
        axis: "spheres[" + index + "].radius",
        value: sphere.radius,
        feasible: { kind: "range", minimum: 0, maximum: null, open: "minimum", unit: "m" },
        reason: "The additional body sphere " + sphere.id + " needs a positive radius",
        fix: "supply the measured radius in metres",
      }));
      continue;
    }
    value.push({ id: sphere.id, radius: sphere.radius, centre: { ...sphere.centre } });
  }
  return errors.length === 0 ? { success: true, value } : { success: false, value, errors };
}
