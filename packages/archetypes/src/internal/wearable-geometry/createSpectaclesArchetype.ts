import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeSpectacles } from "../../props/AutoMovieArchetypeSpectacles";
import type { IWornPropDrawParams } from "./IWornPropDrawParams";
import { WORN_PROP_DRAW_THIN } from "./WORN_PROP_DRAW_THIN";
import { prepareWornPropDraw } from "./prepareWornPropDraw";

/** Build spectacles with the front at Z zero and temples extending toward `-Z`. */
export function createSpectaclesArchetype(
  params: Pick<
    IWornPropDrawParams,
    "id" | "width" | "depth" | "height" | "mass"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSpectacles.Affordance,
  AutoMovieArchetypeSpectacles.Dimension
> {
  const admitted = prepareWornPropDraw<AutoMovieArchetypeSpectacles.Affordance>(
    "spectacles",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;

  // The front standing on its lenses' bottom edge, the temples back from its ends.
  builder.box(
    "front",
    AutoMovieEngineVector3.create(d.width, d.height, WORN_PROP_DRAW_THIN),
    AutoMovieEngineVector3.create(0, d.height / 2, 0),
    {
      color: "#1d1f22",
    },
  );
  for (const [id, sign] of [
    ["leftTemple", 1],
    ["rightTemple", -1],
  ] as const)
    builder.rod(
      id,
      WORN_PROP_DRAW_THIN / 2,
      AutoMovieEngineVector3.create(
        (sign * (d.width - WORN_PROP_DRAW_THIN)) / 2,
        d.height * 0.7,
        -WORN_PROP_DRAW_THIN / 2,
      ),
      AutoMovieEngineVector3.create(
        (sign * (d.width - WORN_PROP_DRAW_THIN)) / 2,
        d.height * 0.7,
        -d.depth,
      ),
      { color: "#1d1f22" },
    );
  builder.affordance({
    id: "hold",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.height / 2, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "precision",
    aperture: WORN_PROP_DRAW_THIN,
  });
  builder.affordance({
    id: "wear",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(
        0,
        d.height * 0.4,
        -WORN_PROP_DRAW_THIN / 2,
      ),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
