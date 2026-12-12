import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRhythmicBall } from "../../gym/AutoMovieArchetypeRhythmicBall";
import { RHYTHMIC_BALL_BANDS } from "./RHYTHMIC_BALL_BANDS";
import { RHYTHMIC_BALL_UNITS } from "./RHYTHMIC_BALL_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** A rubber competition ball for rhythmic gymnastics. */
export function createRhythmicBallArchetype(
  params: AutoMovieArchetypeRhythmicBall.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRhythmicBall.Affordance,
  AutoMovieArchetypeRhythmicBall.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeRhythmicBall.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "rhythmicBall",
      RHYTHMIC_BALL_UNITS,
      seed,
      params,
      errors,
    );
  const values: Record<AutoMovieArchetypeRhythmicBall.Dimension, number> =
    draw.dimensions(RHYTHMIC_BALL_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeRhythmicBall.Affordance,
    AutoMovieArchetypeRhythmicBall.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "rubber",
    id: params.id,
    name: "rhythmic gymnastics ball",
    draw,
  });
  const radius: number = values.diameter / 2;
  const centre = AutoMovieEngineVector3.create(0, radius, 0);
  builder.ball("ball", radius, centre, { color: "#e84d71" });
  builder.affordance({
    id: "grip",
    kind: "handle",
    extent: null,
    frame: AutoMovieArchetypeFrame.upright(centre),
    aperture: values.diameter,
    symmetry: "round",
  });
  builder.affordance({
    id: "palm",
    kind: "surface",
    extent: null,
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
    ),
  });
  return { success: true, value: builder.build(values.mass) };
}
