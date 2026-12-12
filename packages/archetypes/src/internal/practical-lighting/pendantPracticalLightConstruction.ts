import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeLight } from "../../props/AutoMovieArchetypeLight";
import { LIGHT_CORD } from "./LIGHT_CORD";
import type { PracticalLightConstructionPendantContact } from "./PracticalLightConstructionPendantContact";
import { drawPracticalLightConstruction } from "./drawPracticalLightConstruction";

/**
 * Build a suspended lamp with a downward light frame.
 */
export function pendantPracticalLightConstruction(
  params: Omit<AutoMovieArchetypeLight.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<PracticalLightConstructionPendantContact, AutoMovieArchetypeLight.Dimension> {
  const admitted = drawPracticalLightConstruction<PracticalLightConstructionPendantContact>(
    "pendant",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  // A shade whose mouth faces down, hanging on its cord from the hook at the origin.
  const drop: number = d.cord!;
  const mouth: number = -drop - d.height!;
  builder.rod(
    "cord",
    LIGHT_CORD,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, -drop, 0),
    {
      color: "#2c2f33",
      density: 0.2,
    },
  );
  builder.rod(
    "shade",
    d.shade! / 2,
    AutoMovieEngineVector3.create(0, mouth, 0),
    AutoMovieEngineVector3.create(0, -drop, 0),
    {
      color: "#d9d4c7",
    },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, mouth + d.height! / 2, 0),
      AutoMovieEngineVector3.create(-1, 0, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "precision",
    aperture: d.shade!,
  });
  builder.affordance({
    id: "light",
    kind: "socket",
    direction: "along",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, mouth, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "hook",
    kind: "hook",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass!) };
}
