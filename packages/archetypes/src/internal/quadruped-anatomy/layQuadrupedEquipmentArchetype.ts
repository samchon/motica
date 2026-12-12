import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedEquipment } from "../../animals/AutoMovieArchetypeQuadrupedEquipment";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { prepareQuadrupedEquipmentArchetype } from "../quadruped-equipment/prepareQuadrupedEquipmentArchetype";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Add admitted yoke/pack geometry and their three possible real hook sites. */
export function layQuadrupedEquipmentArchetype(
  builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeQuadrupedEquipment.Affordance,
    AutoMovieArchetypeQuadrupedBody.Dimension
  >,
  rig: AutoMovieArchetypeQuadrupedBody.IRig,
  params: AutoMovieArchetypeQuadrupedEquipment.IParams,
  archetype: string,
  spheres: readonly AutoMovieArchetypeQuadrupedEquipment.ISphere[] = [],
): AutoMovieArchetype.IAdmission<undefined> {
  const prepared: ReturnType<typeof prepareQuadrupedEquipmentArchetype> =
    prepareQuadrupedEquipmentArchetype(rig, params, archetype, spheres);
  if (!prepared.success) return { ...refusedArchetypeConstruction(prepared.errors), warnings: prepared.warnings };
  prepared.value.emit(builder);
  return { ...prepared, value: undefined };
}
