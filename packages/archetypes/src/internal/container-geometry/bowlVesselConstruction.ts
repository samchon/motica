import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeVessel } from "../../props/AutoMovieArchetypeVessel";
import type { VesselConstructionBowlContact } from "./VesselConstructionBowlContact";
import { dishGripVesselConstruction } from "./dishGripVesselConstruction";
import { drawVesselConstruction } from "./drawVesselConstruction";

/**
 * Build a bowl held from beneath with two hands.
 */
export function bowlVesselConstruction(
  params: Omit<AutoMovieArchetypeVessel.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<VesselConstructionBowlContact, AutoMovieArchetypeVessel.Dimension> {
  const admitted = drawVesselConstruction<VesselConstructionBowlContact>("bowl", params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  dishGripVesselConstruction(builder, "two-hand");
  return { success: true, value: builder.build(d.mass) };
}
