import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBed } from "../../furniture/AutoMovieArchetypeBed";
import type { BedConstructionCribContact } from "./BedConstructionCribContact";
import { cribCareBedConstruction } from "./cribCareBedConstruction";
import { drawBedConstruction } from "./drawBedConstruction";

/**
 * Build a crib with a mattress and graspable top rails.
 */
export function cribBedConstruction(
  params: Omit<AutoMovieArchetypeBed.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<BedConstructionCribContact, AutoMovieArchetypeBed.Dimension> {
  const admitted = drawBedConstruction<BedConstructionCribContact>("crib", params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  cribCareBedConstruction(builder, d);
  return { success: true, value: builder.build(d.mass!) };
}
