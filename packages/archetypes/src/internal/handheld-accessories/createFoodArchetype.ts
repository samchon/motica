import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeFood } from "../../props/AutoMovieArchetypeFood";
import { FOOD_BANDS } from "./FOOD_BANDS";
import { FOOD_KNUCKLE } from "./FOOD_KNUCKLE";
import { FOOD_MODELS } from "./FOOD_MODELS";
import { FOOD_NAMES } from "./FOOD_NAMES";
import { FOOD_STALK } from "./FOOD_STALK";
import { FOOD_TEAR } from "./FOOD_TEAR";
import { FOOD_UNITS } from "./FOOD_UNITS";
import type { IFoodModel } from "./IFoodModel";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * Food a hand takes to the mouth: a loaf of bread, an apple or a chicken
 * drumstick.
 */
export function createFoodArchetype(
  params: AutoMovieArchetypeFood.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeFood.Affordance,
  AutoMovieArchetypeFood.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeFood.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeFood.Dimension>(
      "food",
      FOOD_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeFood.Kind = params.kind;
  if (!Object.hasOwn(FOOD_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, FOOD_BANDS);
  const drawn: Partial<Record<AutoMovieArchetypeFood.Dimension, number>> =
    draw.dimensions(FOOD_BANDS[kind], FOOD_BANDS);
  // An apple is one of USDA's four portion sizes whole.
  const model: IFoodModel = draw.model<AutoMovieArchetypeFood.Model>(
    "model",
    params.model,
    FOOD_MODELS[kind],
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const d: Partial<Record<AutoMovieArchetypeFood.Dimension, number>> = {
    ...drawn,
    ...model.figures,
  };
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeFood.Affordance,
    AutoMovieArchetypeFood.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "food",
    id: params.id,
    name: FOOD_NAMES[kind],
    draw,
  });

  if (kind === "bread") {
    // Two halves meeting at the middle: the -X one held, the +X one drawn away on the tear.
    const length: number = d.length!;
    const width: number = d.width!;
    const height: number = d.height!;
    const color: string = "#c98f4e";
    for (const [part, sign] of [
      ["half", -1],
      ["torn", 1],
    ] as const)
      builder.box(
        part,
        AutoMovieEngineVector3.create(length / 2, height, width),
        AutoMovieEngineVector3.create((sign * length) / 4, height / 2, 0),
        { color },
      );
    builder.affordance({
      id: "grip",
      kind: "handle",
      symmetry: "half",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(0, height / 2, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      grip: "power",
      aperture: height,
    });
    builder.affordance({
      id: "hold",
      kind: "handle",
      symmetry: "half",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(-length / 4, height / 2, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      grip: "power",
      aperture: height,
    });
    builder.affordance({
      id: "tear",
      kind: "slider",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(length / 4, height / 2, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      grip: "power",
      aperture: height,
      travel: FOOD_TEAR,
      parts: ["torn"],
    });
    builder.affordance({
      id: "bite",
      kind: "surface",
      direction: "along",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(-length / 2, height / 2, 0),
        AutoMovieEngineVector3.create(-1, 0, 0),
      ),
      extent: null,
    });
    return { success: true, value: builder.build(d.mass!) };
  }

  if (kind === "drumstick") {
    // The meat toward -X lying on the floor, the bare knuckle on its axis toward +X.
    const length: number = d.length!;
    const r: number = d.diameter! / 2;
    const knuckle: number = FOOD_KNUCKLE.length;
    const joint: number = length / 2 - knuckle;
    builder.rod(
      "meat",
      r,
      AutoMovieEngineVector3.create(-length / 2, r, 0),
      AutoMovieEngineVector3.create(joint, r, 0),
      {
        color: "#b5703a",
      },
    );
    builder.rod(
      "knuckle",
      FOOD_KNUCKLE.diameter / 2,
      AutoMovieEngineVector3.create(joint, r, 0),
      AutoMovieEngineVector3.create(length / 2, r, 0),
      { color: "#ece3d0" },
    );
    builder.affordance({
      id: "grip",
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(joint + knuckle / 2, r, 0),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(1, 0, 0),
      ),
      extent: null,
      grip: "power",
      aperture: FOOD_KNUCKLE.diameter,
      length: knuckle,
    });
    builder.affordance({
      id: "bite",
      kind: "surface",
      direction: "along",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(-length / 2, r, 0),
        AutoMovieEngineVector3.create(-1, 0, 0),
      ),
      extent: null,
    });
    return { success: true, value: builder.build(d.mass!) };
  }

  // An apple: one ball standing on its base, its stalk up.
  const r: number = d.diameter! / 2;
  builder.ball("flesh", r, AutoMovieEngineVector3.create(0, r, 0), {
    color: "#b8322a",
  });
  builder.rod(
    "stalk",
    FOOD_STALK.radius,
    AutoMovieEngineVector3.create(0, 2 * r, 0),
    AutoMovieEngineVector3.create(0, 2 * r + FOOD_STALK.length, 0),
    { color: "#5a3d22", density: 0.5 },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, r, 0),
      AutoMovieEngineVector3.create(-1, 0, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    grip: "power",
    aperture: 2 * r,
  });
  builder.affordance({
    id: "bite",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, r, r),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass!) };
}
