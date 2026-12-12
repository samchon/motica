import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeWatch } from "../../props/AutoMovieArchetypeWatch";
import type { IWornPropDrawParams } from "./IWornPropDrawParams";
import { WORN_PROP_DRAW_STRAP } from "./WORN_PROP_DRAW_STRAP";
import { WORN_PROP_DRAW_THIN } from "./WORN_PROP_DRAW_THIN";
import { prepareWornPropDraw } from "./prepareWornPropDraw";

/** Build a wristwatch resting dial up with its straight strap along Z. */
export function createWatchArchetype(
  params: Pick<
    IWornPropDrawParams,
    "id" | "width" | "depth" | "height" | "mass"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeWatch.Affordance,
  AutoMovieArchetypeWatch.Dimension
> {
  const admitted = prepareWornPropDraw<AutoMovieArchetypeWatch.Affordance>(
    "watch",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;

  // The strap flat along Z, the case on its middle.
  builder.box(
    "strap",
    AutoMovieEngineVector3.create(
      WORN_PROP_DRAW_STRAP,
      WORN_PROP_DRAW_THIN,
      d.depth,
    ),
    AutoMovieEngineVector3.create(0, WORN_PROP_DRAW_THIN / 2, 0),
    { color: "#2c2f33" },
  );
  builder.box(
    "case",
    AutoMovieEngineVector3.create(d.width, d.height, d.width),
    AutoMovieEngineVector3.create(0, WORN_PROP_DRAW_THIN + d.height / 2, 0),
    { color: "#b9bcc0" },
  );
  builder.affordance({
    id: "hold",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, WORN_PROP_DRAW_THIN + d.height / 2, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "precision",
    aperture: d.width,
  });
  builder.affordance({
    id: "face",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, WORN_PROP_DRAW_THIN + d.height, 0),
    ),
    extent: null,
    width: d.width,
    depth: d.width,
  });
  builder.affordance({
    id: "wear",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
