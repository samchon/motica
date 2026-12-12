import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeVessel } from "../../props/AutoMovieArchetypeVessel";
import type { VesselConstructionVaseContact } from "./VesselConstructionVaseContact";
import { drawVesselConstruction } from "./drawVesselConstruction";

/**
 * Build a vase at the model origin with a grip around the middle.
 */
export function vaseVesselConstruction(
  params: Omit<AutoMovieArchetypeVessel.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<VesselConstructionVaseContact, AutoMovieArchetypeVessel.Dimension> {
  const admitted = drawVesselConstruction<VesselConstructionVaseContact>("vase", params, seed);
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  builder.affordance({
    id: "body",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.height / 2, 0),
      AutoMovieEngineVector3.create(-1, 0, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: d.diameter,
  });
  return { success: true, value: builder.build(d.mass) };
}
