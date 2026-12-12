import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypePell } from "../../weapons/AutoMovieArchetypePell";
import { PELL_BANDS } from "./PELL_BANDS";
import { PELL_UNITS } from "./PELL_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A pell: the upright post a swordsman strikes in solo drill. */
export function createPellArchetype(
  params: AutoMovieArchetypePell.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypePell.Affordance,
  AutoMovieArchetypePell.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypePell.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypePell.Dimension>(
      "pell",
      PELL_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypePell.Dimension, number> = draw.dimensions(
    PELL_BANDS,
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypePell.Affordance,
    AutoMovieArchetypePell.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "wood",
    id: params.id,
    name: "pell",
    draw,
  });
  builder.rod(
    "post",
    d.diameter / 2,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, d.height, 0),
    {
      color: "#a9825a",
    },
  );
  builder.affordance({
    id: "target",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.height / 2, d.diameter / 2),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: d.diameter,
    depth: d.height,
  });
  builder.affordance({
    id: "top",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.height, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
