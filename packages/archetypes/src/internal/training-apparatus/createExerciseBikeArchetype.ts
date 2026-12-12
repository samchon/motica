import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeExerciseBike } from "../../gym/AutoMovieArchetypeExerciseBike";
import { EXERCISE_BIKE_BANDS } from "./EXERCISE_BIKE_BANDS";
import { EXERCISE_BIKE_BRACKET } from "./EXERCISE_BIKE_BRACKET";
import { EXERCISE_BIKE_FOOTPRINT } from "./EXERCISE_BIKE_FOOTPRINT";
import { EXERCISE_BIKE_GRIP } from "./EXERCISE_BIKE_GRIP";
import { EXERCISE_BIKE_PEDAL } from "./EXERCISE_BIKE_PEDAL";
import { EXERCISE_BIKE_REACH } from "./EXERCISE_BIKE_REACH";
import { EXERCISE_BIKE_SADDLE } from "./EXERCISE_BIKE_SADDLE";
import { EXERCISE_BIKE_SETBACK } from "./EXERCISE_BIKE_SETBACK";
import { EXERCISE_BIKE_STANCE } from "./EXERCISE_BIKE_STANCE";
import { EXERCISE_BIKE_TUBE } from "./EXERCISE_BIKE_TUBE";
import { EXERCISE_BIKE_UNITS } from "./EXERCISE_BIKE_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A stationary exercise bike (an indoor cycle): a frame on a floor base with a
 * saddle, a handlebar, a crank and two pedals.
 */
export function createExerciseBikeArchetype(
  params: AutoMovieArchetypeExerciseBike.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeExerciseBike.Affordance,
  AutoMovieArchetypeExerciseBike.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeExerciseBike.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeExerciseBike.Dimension>(
      "exerciseBike",
      EXERCISE_BIKE_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeExerciseBike.Dimension, number> =
    draw.dimensions(EXERCISE_BIKE_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeExerciseBike.Affordance,
    AutoMovieArchetypeExerciseBike.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: "exercise bike",
    draw,
  });
  const steel: string = "#55595f";
  const saddle: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    d.saddleHeight,
    -EXERCISE_BIKE_SETBACK,
  );
  const bars: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    d.handlebarHeight,
    EXERCISE_BIKE_REACH,
  );
  builder.box(
    "base",
    AutoMovieEngineVector3.create(
      EXERCISE_BIKE_FOOTPRINT.width,
      0.06,
      EXERCISE_BIKE_FOOTPRINT.length,
    ),
    AutoMovieEngineVector3.create(0, 0.03, 0),
    { color: "#2c2f33" },
  );
  builder.rod(
    "seatPost",
    EXERCISE_BIKE_TUBE,
    AutoMovieEngineVector3.create(0, 0.06, saddle.z),
    AutoMovieEngineVector3.create(0, saddle.y - 0.03, saddle.z),
    { color: steel },
  );
  builder.rod(
    "stem",
    EXERCISE_BIKE_TUBE,
    AutoMovieEngineVector3.create(0, 0.06, bars.z),
    AutoMovieEngineVector3.create(0, bars.y, bars.z),
    {
      color: steel,
    },
  );
  builder.rod(
    "downTube",
    EXERCISE_BIKE_TUBE,
    AutoMovieEngineVector3.create(0, EXERCISE_BIKE_BRACKET, 0),
    AutoMovieEngineVector3.create(0, EXERCISE_BIKE_BRACKET, bars.z),
    {
      color: steel,
    },
  );
  builder.box(
    "saddle",
    AutoMovieEngineVector3.create(d.saddleWidth, 0.03, EXERCISE_BIKE_SADDLE),
    AutoMovieEngineVector3.create(0, saddle.y - 0.015, saddle.z),
    {
      color: "#22262b",
    },
  );
  builder.affordance({
    id: "saddle",
    kind: "seat",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(
        0,
        saddle.y,
        saddle.z + EXERCISE_BIKE_SADDLE / 2,
      ),
    ),
    extent: null,
    depth: EXERCISE_BIKE_SADDLE,
    width: d.saddleWidth,
    astride: true,
    // The rider's feet rest on the two pedals the crank carries.
    footrests: { left: "leftPedal", right: "rightPedal" },
  });
  builder.rod(
    "handlebar",
    EXERCISE_BIKE_GRIP / 2,
    AutoMovieEngineVector3.create(-d.handlebarWidth / 2, bars.y, bars.z),
    AutoMovieEngineVector3.create(d.handlebarWidth / 2, bars.y, bars.z),
    {
      color: "#1d1f22",
    },
  );
  for (const [id, sign] of [
    ["leftGrip", 1],
    ["rightGrip", -1],
  ] as const)
    builder.affordance({
      id,
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(
          sign * (d.handlebarWidth / 2 - 0.06),
          bars.y,
          bars.z,
        ),
      ),
      extent: null,
      grip: "power",
      aperture: EXERCISE_BIKE_GRIP,
      length: 0.12,
    });
  const half: number = EXERCISE_BIKE_STANCE / 2;
  builder.rod(
    "crank-left",
    0.01,
    AutoMovieEngineVector3.create(half, EXERCISE_BIKE_BRACKET, 0),
    AutoMovieEngineVector3.create(half, EXERCISE_BIKE_BRACKET + d.crank, 0),
    { color: "#8a8d91" },
  );
  builder.rod(
    "crank-right",
    0.01,
    AutoMovieEngineVector3.create(-half, EXERCISE_BIKE_BRACKET, 0),
    AutoMovieEngineVector3.create(-half, EXERCISE_BIKE_BRACKET - d.crank, 0),
    { color: "#8a8d91" },
  );
  builder.affordance({
    id: "crank",
    kind: "crank",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(half, EXERCISE_BIKE_BRACKET, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
    ),
    extent: null,
    radius: d.crank,
    parts: ["crank-left", "crank-right"],
  });
  for (const [id, sign] of [
    ["leftPedal", 1],
    ["rightPedal", -1],
  ] as const) {
    const at: IAutoMovieVector3 = AutoMovieEngineVector3.create(
      sign * (half + EXERCISE_BIKE_PEDAL.width / 2),
      EXERCISE_BIKE_BRACKET + sign * d.crank,
      0,
    );
    builder.box(
      `pedal-${sign === 1 ? "left" : "right"}`,
      AutoMovieEngineVector3.create(
        EXERCISE_BIKE_PEDAL.width,
        0.02,
        EXERCISE_BIKE_PEDAL.depth,
      ),
      AutoMovieEngineVector3.create(at.x, at.y - 0.01, at.z),
      {
        color: "#22262b",
      },
    );
    builder.affordance({
      id,
      kind: "pedal",
      frame: AutoMovieArchetypeFrame.upright(at),
      extent: null,
      width: EXERCISE_BIKE_PEDAL.width,
      depth: EXERCISE_BIKE_PEDAL.depth,
      parts: [`pedal-${sign === 1 ? "left" : "right"}`],
      rides: "crank",
    });
  }
  return { success: true, value: builder.build(d.mass) };
}
