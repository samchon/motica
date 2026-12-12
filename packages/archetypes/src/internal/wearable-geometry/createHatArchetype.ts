import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeHat } from "../../props/AutoMovieArchetypeHat";
import type { IWornPropDrawParams } from "./IWornPropDrawParams";
import { WORN_PROP_DRAW_THIN } from "./WORN_PROP_DRAW_THIN";
import { prepareWornPropDraw } from "./prepareWornPropDraw";

/** Build a hat standing on a circular brim with its crown toward `+Y`. */
export function createHatArchetype(
  params: Pick<
    IWornPropDrawParams,
    "id" | "width" | "depth" | "height" | "mass"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeHat.Affordance,
  AutoMovieArchetypeHat.Dimension
> {
  const admitted = prepareWornPropDraw<AutoMovieArchetypeHat.Affordance>(
    "hat",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;

  // The brim on the table, the crown up from it.
  builder.rod(
    "brim",
    d.width / 2,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, WORN_PROP_DRAW_THIN, 0),
    {
      color: "#3a3d42",
    },
  );
  builder.rod(
    "crown",
    d.depth / 2,
    AutoMovieEngineVector3.create(0, WORN_PROP_DRAW_THIN, 0),
    AutoMovieEngineVector3.create(0, d.height, 0),
    {
      color: "#3a3d42",
    },
  );
  builder.affordance({
    id: "hold",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(
        -(d.width / 2 - 0.02),
        WORN_PROP_DRAW_THIN / 2,
        0,
      ),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "precision",
    aperture: WORN_PROP_DRAW_THIN,
  });
  // The head goes in from the brim's opening as far as the crown's
  // inside top, which rests on the head's crown.
  builder.affordance({
    id: "wear",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.height - WORN_PROP_DRAW_THIN, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
