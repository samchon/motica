import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeWaterPoloBall } from "../../sport/AutoMovieArchetypeWaterPoloBall";
import { WATER_POLO_BALL_BANDS } from "./WATER_POLO_BALL_BANDS";
import { WATER_POLO_BALL_UNITS } from "./WATER_POLO_BALL_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A single water polo ball within the senior men's regulation size band. */
export function createWaterPoloBallArchetype(
  params: AutoMovieArchetypeWaterPoloBall.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeWaterPoloBall.Affordance,
  AutoMovieArchetypeWaterPoloBall.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeWaterPoloBall.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "waterPoloBall",
      WATER_POLO_BALL_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeWaterPoloBall.Dimension, number> =
    draw.dimensions(WATER_POLO_BALL_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeWaterPoloBall.Affordance,
    AutoMovieArchetypeWaterPoloBall.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "water polo ball",
    material: "rubber",
    draw,
  });
  const radius: number = d.circumference / (2 * Math.PI);
  const center = AutoMovieEngineVector3.create(0, 0, 0);
  builder.ball("ball", radius, center, { color: "#edc93b" });
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.upright(center),
    extent: null,
    grip: "power",
    aperture: 2 * radius,
  });
  builder.affordance({
    id: "top",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, radius, 0),
    ),
    extent: null,
  });
  return { success: true, value: builder.build(d.mass) };
}
