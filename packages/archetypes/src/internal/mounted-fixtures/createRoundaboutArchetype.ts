import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeRoundabout } from "../../architecture/AutoMovieArchetypeRoundabout";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { ROUNDABOUT_BANDS } from "./ROUNDABOUT_BANDS";
import { ROUNDABOUT_UNITS } from "./ROUNDABOUT_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A playground roundabout's base: the spindle the disc turns on, whose axis is
 * `+y` through the origin, with the ground at `y = 0`.
 */
export function createRoundaboutArchetype(
  params: AutoMovieArchetypeRoundabout.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRoundabout.Affordance,
  AutoMovieArchetypeRoundabout.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeRoundabout.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "roundabout",
      ROUNDABOUT_UNITS,
      seed,
      params,
      errors,
    );
  const {
    radius,
    height,
    mass,
  }: Record<AutoMovieArchetypeRoundabout.Dimension, number> = draw.dimensions(
    ROUNDABOUT_BANDS,
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeRoundabout.Affordance,
    AutoMovieArchetypeRoundabout.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "roundabout",
    material: "steel",
    draw,
  });
  builder.rod(
    "spindle",
    0.06,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, height - 0.03, 0),
    { color: "#555555" },
  );
  builder.affordance({
    id: "ground",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
    width: 2 * radius + 2,
    depth: 2 * radius + 2,
  });
  return { success: true, value: builder.build(mass) };
}
