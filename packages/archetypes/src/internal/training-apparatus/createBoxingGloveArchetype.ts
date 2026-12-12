import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeBoxingGlove } from "../../gym/AutoMovieArchetypeBoxingGlove";
import { BOXING_GLOVE_BANDS } from "./BOXING_GLOVE_BANDS";
import { BOXING_GLOVE_CUFF } from "./BOXING_GLOVE_CUFF";
import { BOXING_GLOVE_UNITS } from "./BOXING_GLOVE_UNITS";
import { BOXING_GLOVE_WEIGHTS } from "./BOXING_GLOVE_WEIGHTS";
import type { IBoxingGloveWeight } from "./IBoxingGloveWeight";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A boxing glove, lying on its palm with the fist toward `+Z` and the cuff back
 * along `-Z`.
 */
export function createBoxingGloveArchetype(
  params: AutoMovieArchetypeBoxingGlove.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBoxingGlove.Affordance,
  AutoMovieArchetypeBoxingGlove.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBoxingGlove.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBoxingGlove.Dimension>(
      "boxingGlove",
      BOXING_GLOVE_UNITS,
      seed,
      params,
      errors,
    );
  const weight: IBoxingGloveWeight = draw.model(
    "weight",
    params.weight,
    BOXING_GLOVE_WEIGHTS,
  );
  const d: Record<AutoMovieArchetypeBoxingGlove.Dimension, number> = {
    ...draw.dimensions(BOXING_GLOVE_BANDS),
    mass: weight.figures.mass,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBoxingGlove.Affordance,
    AutoMovieArchetypeBoxingGlove.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "soft",
    id: params.id,
    name: `boxing glove ${weight.name}`,
    draw,
  });
  builder.box(
    "fist",
    AutoMovieEngineVector3.create(d.width, d.height, d.length),
    AutoMovieEngineVector3.create(0, d.height / 2, d.length / 2),
    {
      color: "#b3262d",
    },
  );
  builder.box(
    "cuff",
    AutoMovieEngineVector3.create(
      d.width * BOXING_GLOVE_CUFF,
      d.height * BOXING_GLOVE_CUFF,
      d.cuff,
    ),
    AutoMovieEngineVector3.create(
      0,
      (d.height * BOXING_GLOVE_CUFF) / 2,
      -d.cuff / 2,
    ),
    { color: "#b3262d" },
  );
  builder.affordance({
    id: "wear",
    kind: "socket",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.height / 2, d.length / 2),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "face",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, d.height / 2, d.length),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: d.width,
    depth: d.height,
  });
  return { success: true, value: builder.build(d.mass) };
}
