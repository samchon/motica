import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypePlyoBox } from "../../gym/AutoMovieArchetypePlyoBox";
import { PLYO_BOX_BANDS } from "./PLYO_BOX_BANDS";
import { PLYO_BOX_UNITS } from "./PLYO_BOX_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** A plyometric box: a closed wooden box stepped or jumped onto. */
export function createPlyoBoxArchetype(
  params: AutoMovieArchetypePlyoBox.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypePlyoBox.Affordance,
  AutoMovieArchetypePlyoBox.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypePlyoBox.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypePlyoBox.Dimension>(
      "plyoBox",
      PLYO_BOX_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypePlyoBox.Kind = params.kind ?? "wood";
  if (!Object.hasOwn(PLYO_BOX_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, PLYO_BOX_BANDS);
  const d: Record<AutoMovieArchetypePlyoBox.Dimension, number> = draw.dimensions(
    PLYO_BOX_BANDS[kind],
    PLYO_BOX_BANDS,
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypePlyoBox.Affordance,
    AutoMovieArchetypePlyoBox.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "wood",
    id: params.id,
    name: "plyometric box",
    draw,
  });
  builder.box(
    "box",
    AutoMovieEngineVector3.create(d.width, d.height, d.depth),
    AutoMovieEngineVector3.create(0, d.height / 2, 0),
    { color: "#c9a36b" },
  );
  builder.affordance({
    id: "surface",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.height, 0),
    ),
    extent: null,
    width: d.width,
    depth: d.depth,
  });
  return { success: true, value: builder.build(d.mass, { rests: "wood" }) };
}
