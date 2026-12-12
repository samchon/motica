import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeSled } from "../../gym/AutoMovieArchetypeSled";
import type { ISledModel } from "./ISledModel";
import { SLED_BANDS } from "./SLED_BANDS";
import { SLED_BASE } from "./SLED_BASE";
import { SLED_HAND } from "./SLED_HAND";
import { SLED_MODELS } from "./SLED_MODELS";
import { SLED_POLE } from "./SLED_POLE";
import { SLED_UNITS } from "./SLED_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A push sled: a weighted base on the floor with two upright poles a pusher
 * leans into.
 */
export function createSledArchetype(
  params: AutoMovieArchetypeSled.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSled.Affordance,
  AutoMovieArchetypeSled.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeSled.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeSled.Dimension>(
      "sled",
      SLED_UNITS,
      seed,
      params,
      errors,
    );
  const model: ISledModel = draw.model("model", params.model, SLED_MODELS);
  const d: Record<AutoMovieArchetypeSled.Dimension, number> = {
    ...draw.dimensions(SLED_BANDS),
    ...model.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const width: number = d.width;
  const length: number = d.length;
  const height: number = d.height;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeSled.Affordance,
    AutoMovieArchetypeSled.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: `push sled ${model.name}`,
    draw,
  });
  builder.box(
    "base",
    AutoMovieEngineVector3.create(width, SLED_BASE, length),
    AutoMovieEngineVector3.create(0, SLED_BASE / 2, length / 2),
    {
      color: "#2c2f33",
      density: 3,
    },
  );
  for (const [id, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const) {
    const x: number = (sign * d.spacing) / 2;
    builder.rod(
      `${id}Pole`,
      SLED_POLE / 2,
      AutoMovieEngineVector3.create(x, SLED_BASE, SLED_POLE),
      AutoMovieEngineVector3.create(x, height, SLED_POLE),
      {
        color: "#8a8d91",
      },
    );
    builder.affordance({
      id,
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(x, height - SLED_HAND, SLED_POLE),
        AutoMovieEngineVector3.create(0, 0, -1),
        AutoMovieEngineVector3.create(0, 1, 0),
      ),
      extent: null,
      grip: "power",
      aperture: SLED_POLE,
      length: SLED_HAND,
    });
  }
  builder.affordance({
    id: "deck",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, SLED_BASE, length / 2),
    ),
    extent: null,
    width,
    depth: length,
  });
  return { success: true, value: builder.build(d.mass) };
}
