import type { AutoMovieArchetypeQuadrupedBody } from "../../animals/AutoMovieArchetypeQuadrupedBody";
import type { AutoMovieArchetypeQuadrupedEquipment } from "../../animals/AutoMovieArchetypeQuadrupedEquipment";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { IQuadrupedEquipmentPlan } from "./IQuadrupedEquipmentPlan";
import { planQuadrupedEquipmentPack } from "./planQuadrupedEquipmentPack";
import { planQuadrupedEquipmentYoke } from "./planQuadrupedEquipmentYoke";
import { prepareQuadrupedEquipmentPlan } from "./prepareQuadrupedEquipmentPlan";

/** Admit and plan complete authored equipment without mutating a builder. */
export function prepareQuadrupedEquipmentArchetype(
  rig: Pick<AutoMovieArchetypeQuadrupedBody.IRig, "neck" | "poll" | "neckRadius" | "back" | "trunk" | "barrel">,
  params: AutoMovieArchetypeQuadrupedEquipment.IParams,
  archetype: string,
  spheres: readonly AutoMovieArchetypeQuadrupedEquipment.ISphere[] = [],
): AutoMovieArchetype.IAdmission<IQuadrupedEquipmentPlan> {
  const plan: IQuadrupedEquipmentPlan = prepareQuadrupedEquipmentPlan(
    archetype,
    spheres,
  );
  const { yoke, pack } = params;
  if (yoke !== undefined) planQuadrupedEquipmentYoke(plan, rig, yoke);
  if (pack !== undefined) planQuadrupedEquipmentPack(plan, rig, pack);
  return plan.findings.length === 0
    ? { success: true, value: plan }
    : { success: false, value: null, errors: plan.findings };
}
