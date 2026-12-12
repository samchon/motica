import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeShowcase } from "../../furniture/AutoMovieArchetypeShowcase";
import type { IShowcaseModelFigures } from "./IShowcaseModelFigures";
import { SHOWCASE_CASE as CASE } from "./SHOWCASE_CASE";
import { SHOWCASE_MODELS } from "./SHOWCASE_MODELS";
import { SHOWCASE_UNITS } from "./SHOWCASE_UNITS";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build a closed display-case model from a Full Vision catalogue entry. */
export function createShowcaseArchetype(
  params: AutoMovieArchetypeShowcase.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeShowcase.Affordance,
  AutoMovieArchetypeShowcase.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeShowcase.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeShowcase.Dimension>(
      "showcase",
      SHOWCASE_UNITS,
      seed,
      {},
      errors,
    );
  const model: AutoMovieArchetypeDrawSession.IModelEntry<
    AutoMovieArchetypeShowcase.Model,
    Readonly<IShowcaseModelFigures>
  > = draw.model("model", params.model, SHOWCASE_MODELS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeShowcase.Affordance,
    AutoMovieArchetypeShowcase.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "glass",
    id: params.id,
    name: `glass showcase ${model.name}`,
    draw,
  });
  const length: number = model.figures.length;
  builder.box(
    "case",
    AutoMovieEngineVector3.create(length, CASE.height, CASE.depth),
    AutoMovieEngineVector3.create(0, CASE.height / 2, 0),
    {
      color: "#d9e4e8",
    },
  );
  builder.affordance({
    id: "top",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, CASE.height, 0),
    ),
    extent: null,
    width: length,
    depth: CASE.depth,
  });
  builder.affordance({
    id: "edge",
    kind: "ledge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, CASE.height, CASE.depth / 2),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    length,
  });
  return { success: true, value: builder.build(model.figures.mass) };
}
