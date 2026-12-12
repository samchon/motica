import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeLure } from "../../props/AutoMovieArchetypeLure";
import { LURE_BANDS } from "./LURE_BANDS";
import { LURE_UNITS } from "./LURE_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A small fishing lure: a body the line ties to at its `eye`, cast from a rod's
 * tip and drawn back through the water.
 */
export function createLureArchetype(
  params: AutoMovieArchetypeLure.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLure.Affordance,
  AutoMovieArchetypeLure.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeLure.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeLure.Dimension>(
      "lure",
      LURE_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeLure.Dimension, number> = draw.dimensions(
    LURE_BANDS,
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeLure.Affordance,
    AutoMovieArchetypeLure.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "plastic",
    id: params.id,
    name: "lure",
    draw,
  });
  const width: number = d.length / 4;
  builder.box(
    "body",
    AutoMovieEngineVector3.create(width, width, d.length),
    AutoMovieEngineVector3.create(0, 0, 0),
    { color: "#c0c4c8" },
  );
  builder.affordance({
    id: "eye",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, d.length / 2),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
