import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBed } from "../../furniture/AutoMovieArchetypeBed";
import type { BedConstructionGurneyContact } from "./BedConstructionGurneyContact";
import { drawBedConstruction } from "./drawBedConstruction";
import { gurneyCareBedConstruction } from "./gurneyCareBedConstruction";

/**
 * Build a stretcher on casters with a supported patient surface.
 */
export function gurneyBedConstruction(
  params: Omit<AutoMovieArchetypeBed.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<BedConstructionGurneyContact, AutoMovieArchetypeBed.Dimension> {
  const admitted = drawBedConstruction<BedConstructionGurneyContact>("gurney", params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  gurneyCareBedConstruction(builder, d);
  return { success: true, value: builder.build(d.mass!) };
}
