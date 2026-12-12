import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedLead } from "../../animals/AutoMovieArchetypeQuadrupedLead";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import type { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { emitQuadrupedLeadPlan } from "./emitQuadrupedLeadPlan";
import { prepareQuadrupedLeadPlan } from "./prepareQuadrupedLeadPlan";

/**
 * Fits an annular collar around the neutral neck and makes a straight lead
 * extending across `+X` from the collar's middle.
 */
export function layQuadrupedLeadArchetype<Id extends string, Dimension extends string>(
  builder: AutoMovieArchetypeBuilder<Id, Dimension>,
  rig: AutoMovieArchetypeQuadrupedBody.IRig,
  id: Id,
  tack: AutoMovieArchetypeQuadrupedLead.IParams,
  archetype: string,
): AutoMovieArchetype.IAdmission<undefined> {
  const prepared: ReturnType<typeof prepareQuadrupedLeadPlan> =
    prepareQuadrupedLeadPlan(rig, tack, archetype);
  if (!prepared.success)
    return { ...refusedArchetypeConstruction(prepared.errors), warnings: prepared.warnings };
  emitQuadrupedLeadPlan(prepared.value, builder, id);
  return { ...prepared, value: undefined };
}
