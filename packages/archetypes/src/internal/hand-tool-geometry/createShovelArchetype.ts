import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeShovel } from "../../props/AutoMovieArchetypeShovel";
import type { ILongImplementDrawParams } from "./ILongImplementDrawParams";

import { LONG_IMPLEMENT_DRAW_BLADE_WIDTH } from "./LONG_IMPLEMENT_DRAW_BLADE_WIDTH";
import { LONG_IMPLEMENT_DRAW_D_GRIP } from "./LONG_IMPLEMENT_DRAW_D_GRIP";
import { groundToolLongImplementDraw } from "./groundToolLongImplementDraw";
import { prepareLongImplementDraw } from "./prepareLongImplementDraw";

/** Shovel resting on its blade edge with a two-hand shaft and top D grip. */
export function createShovelArchetype(
  params: Pick<
    ILongImplementDrawParams,
    "id" | "length" | "shaftDiameter" | "mass"
  > = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeShovel.Affordance,
  AutoMovieArchetypeShovel.Dimension
> {
  const admitted = prepareLongImplementDraw<"shovel", AutoMovieArchetypeShovel.Affordance>(
    "shovel",
    params,
    seed,
  );
  if (!admitted.success) return admitted;
  const { builder, d } = admitted.value;
  const radius: number = d.shaftDiameter / 2;
  const length: number = d.length;
  const top: number = length - 0.1;

  groundToolLongImplementDraw(
    builder,
    {
      width: LONG_IMPLEMENT_DRAW_BLADE_WIDTH,
      height: 0.29,
      depth: 0.004,
      color: "#6c7076",
      density: 8,
    },
    { radius, top },
  );

  // The D grip: a cross bar held from above, joined to the shaft by its yoke.
  builder.rod(
    "grip",
    radius,
    AutoMovieEngineVector3.create(
      -LONG_IMPLEMENT_DRAW_D_GRIP / 2,
      length - radius,
      0,
    ),
    AutoMovieEngineVector3.create(
      LONG_IMPLEMENT_DRAW_D_GRIP / 2,
      length - radius,
      0,
    ),
    { color: "#b98d5b" },
  );
  builder.box(
    "yoke",
    AutoMovieEngineVector3.create(0.12, 0.1 - 2 * radius, 0.01),
    AutoMovieEngineVector3.create(0, top + (0.1 - 2 * radius) / 2, 0),
    { color: "#b98d5b", density: 0.2 },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, length - radius, 0),
    ),
    extent: null,
    grip: "power",
    aperture: 2 * radius,
    length: LONG_IMPLEMENT_DRAW_D_GRIP,
  });
  return { success: true, value: builder.build(d.mass) };
}
