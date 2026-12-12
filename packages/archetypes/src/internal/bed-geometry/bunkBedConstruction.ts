import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import type { AutoMovieArchetypeBed } from "../../furniture/AutoMovieArchetypeBed";
import type { BedConstructionBunkContact } from "./BedConstructionBunkContact";
import { bunkCareBedConstruction } from "./bunkCareBedConstruction";
import { drawBedConstruction } from "./drawBedConstruction";

/**
 * Build a bunk bed with two sleep surfaces and a graspable guard rail.
 */
export function bunkBedConstruction(
  params: Omit<AutoMovieArchetypeBed.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<BedConstructionBunkContact, AutoMovieArchetypeBed.Dimension> {
  const admitted = drawBedConstruction<BedConstructionBunkContact>("bunk", params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  bunkCareBedConstruction(builder, d);
  return { success: true, value: builder.build(d.mass!, { rests: "wood" }) };
}
