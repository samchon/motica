import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeSpringboard } from "../../gym/AutoMovieArchetypeSpringboard";
import { SPRINGBOARD_BANDS } from "./SPRINGBOARD_BANDS";
import { SPRINGBOARD_UNITS } from "./SPRINGBOARD_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A vault's springboard: a board the gymnast lands on with both feet out of the
 * run-up hurdle and takes off from toward the vaulting table.
 */
export function createSpringboardArchetype(
  params: AutoMovieArchetypeSpringboard.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSpringboard.Affordance,
  AutoMovieArchetypeSpringboard.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeSpringboard.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeSpringboard.Dimension>(
      "springboard",
      SPRINGBOARD_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeSpringboard.Dimension, number> =
    draw.dimensions(SPRINGBOARD_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeSpringboard.Affordance,
    AutoMovieArchetypeSpringboard.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "wood",
    id: params.id,
    name: "springboard",
    draw,
  });
  builder.box(
    "board",
    AutoMovieEngineVector3.create(d.width, d.height, d.length),
    AutoMovieEngineVector3.create(0, d.height / 2, 0),
    { color: "#c9b48a" },
  );
  builder.affordance({
    id: "surface",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.height, 0),
    ),
    extent: null,
    width: d.width,
    depth: d.length,
  });
  return { success: true, value: builder.build(d.mass) };
}
