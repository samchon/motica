import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeLight } from "../../props/AutoMovieArchetypeLight";
import { LIGHT_BASE } from "./LIGHT_BASE";
import { LIGHT_SHADE_MASS } from "./LIGHT_SHADE_MASS";
import { LIGHT_STEM } from "./LIGHT_STEM";
import type { PracticalLightConstructionStandingContact } from "./PracticalLightConstructionStandingContact";
import type { PracticalLightConstructionStandingKind } from "./PracticalLightConstructionStandingKind";
import { drawPracticalLightConstruction } from "./drawPracticalLightConstruction";

/**
 * Build a standing lamp with its source inside the shade.
 */
export function standingPracticalLightConstruction(
  kind: PracticalLightConstructionStandingKind,
  params: Omit<AutoMovieArchetypeLight.IParams, "kind">,
  seed?: number,
): AutoMovieArchetype.IConstruction<PracticalLightConstructionStandingContact, AutoMovieArchetypeLight.Dimension> {
  const admitted = drawPracticalLightConstruction<PracticalLightConstructionStandingContact>(
    kind,
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  // A round base on the floor, a stem up to the lampholder, and the shade round it below the lamp's top.
  // The shade weighs its own net weight; the base's net weight is split between the plate and the stem by volume.
  const plate: number = d.base! * LIGHT_BASE;
  const stem: number = d.base! * LIGHT_STEM;
  const bottom: number = d.overall! - d.height!;
  const shade: number = LIGHT_SHADE_MASS[kind] / d.mass!;
  const plateVolume: number = (d.base! / 2) ** 2 * plate;
  const stemVolume: number = stem ** 2 * (d.stem! - plate);
  const share: number =
    ((1 - shade) * plateVolume) / (plateVolume + stemVolume);
  builder.rod(
    "base",
    d.base! / 2,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, plate, 0),
    {
      color: "#b8bbbe",
      share,
    },
  );
  builder.rod(
    "stem",
    stem,
    AutoMovieEngineVector3.create(0, plate, 0),
    AutoMovieEngineVector3.create(0, d.stem!, 0),
    {
      color: "#b8bbbe",
      share: 1 - shade - share,
    },
  );
  builder.rod(
    "shade",
    d.shade! / 2,
    AutoMovieEngineVector3.create(0, bottom, 0),
    AutoMovieEngineVector3.create(0, d.overall!, 0),
    {
      color: "#efece4",
      share: shade,
    },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, bottom + d.height! / 2, 0),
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
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.stem!, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass!) };
}
