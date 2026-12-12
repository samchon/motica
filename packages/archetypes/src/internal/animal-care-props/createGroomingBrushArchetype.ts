import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeGroomingBrush } from "../../animals/AutoMovieArchetypeGroomingBrush";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { GROOMING_BRUSH_BACK } from "./GROOMING_BRUSH_BACK";
import { GROOMING_BRUSH_BANDS } from "./GROOMING_BRUSH_BANDS";
import { GROOMING_BRUSH_MASS } from "./GROOMING_BRUSH_MASS";
import { GROOMING_BRUSH_UNITS } from "./GROOMING_BRUSH_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A horse's body brush: a flat wooden back held in the palm and a block of
 * bristles under it.
 */
export function createGroomingBrushArchetype(
  params: AutoMovieArchetypeGroomingBrush.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeGroomingBrush.Affordance,
  AutoMovieArchetypeGroomingBrush.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeGroomingBrush.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeGroomingBrush.Dimension>(
      "groomingBrush",
      GROOMING_BRUSH_UNITS,
      seed,
      params,
      errors,
    );
  const { length, width, bristle }: Record<AutoMovieArchetypeGroomingBrush.Dimension, number> =
    draw.dimensions(GROOMING_BRUSH_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeGroomingBrush.Affordance,
    AutoMovieArchetypeGroomingBrush.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "wood",
    id: params.id,
    name: "body brush",
    draw,
  });
  builder.box(
    "bristles",
    AutoMovieEngineVector3.create(width, bristle, length),
    AutoMovieEngineVector3.create(0, bristle / 2, 0),
    { color: "#c9b48a" },
  );
  builder.box(
    "back",
    AutoMovieEngineVector3.create(width, GROOMING_BRUSH_BACK, length),
    AutoMovieEngineVector3.create(0, bristle + GROOMING_BRUSH_BACK / 2, 0),
    { color: "#7a4a2a" },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, bristle + GROOMING_BRUSH_BACK, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    aperture: GROOMING_BRUSH_BACK,
  });
  builder.affordance({
    id: "face",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(GROOMING_BRUSH_MASS) };
}
