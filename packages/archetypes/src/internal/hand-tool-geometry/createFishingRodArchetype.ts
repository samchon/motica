import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeFishingRod } from "../../props/AutoMovieArchetypeFishingRod";

import { LONG_IMPLEMENT_DRAW_ROD_GRIP } from "./LONG_IMPLEMENT_DRAW_ROD_GRIP";
import { prepareLongImplementDraw } from "./prepareLongImplementDraw";

/** Fishing rod standing on its butt, with a lower grip and an axial tip. */
export function createFishingRodArchetype(
  params: AutoMovieArchetypeFishingRod.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeFishingRod.Affordance,
  AutoMovieArchetypeFishingRod.Dimension
> {
  const admitted = prepareLongImplementDraw<"fishingRod", AutoMovieArchetypeFishingRod.Affordance>(
    "fishingRod",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const length: number = d.length!;
  const radius: number = d.shaftDiameter / 2;
  builder.rod(
    "rod",
    radius,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, length, 0),
    {
      color: "#2c2f33",
    },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, LONG_IMPLEMENT_DRAW_ROD_GRIP / 2, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: 2 * radius,
    length: LONG_IMPLEMENT_DRAW_ROD_GRIP,
  });
  builder.affordance({
    id: "tip",
    kind: "surface",
    direction: "along",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, length, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass!) };
}
