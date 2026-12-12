import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { AutoMovieArchetypeCanoePaddle } from "../../vehicles/AutoMovieArchetypeCanoePaddle";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { CANOE_PADDLE_BANDS } from "./CANOE_PADDLE_BANDS";
import { CANOE_PADDLE_UNITS } from "./CANOE_PADDLE_UNITS";
import { drawPaddleBlade } from "./drawPaddleBlade";
import { gripPaddleBlade } from "./gripPaddleBlade";
import { tipPaddleBlade } from "./tipPaddleBlade";

/**
 * Build a single-blade wooden canoe paddle with a transverse T-grip.
 *
 * @param params Optional scene ID and values equal to the fixed figures in
 *   `CANOE_PADDLE_BANDS`.
 * @param seed Draws within each free dimension's band. Omit for midpoints.
 * @returns The paddle or independent invalid-dimension findings.
 */
export function createCanoePaddleArchetype(
  params: AutoMovieArchetypeCanoePaddle.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCanoePaddle.Affordance,
  AutoMovieArchetypeCanoePaddle.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeCanoePaddle.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "canoePaddle",
      CANOE_PADDLE_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeCanoePaddle.Dimension, number> =
    draw.dimensions(CANOE_PADDLE_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCanoePaddle.Affordance,
    AutoMovieArchetypeCanoePaddle.Dimension
  > = new AutoMovieArchetypeBuilder({
    name: "canoe paddle",
    material: "wood",
    id: params.id,
    draw,
  });
  const half: number = d.length / 2;
  const shoulder: number = -half + d.bladeLength;
  const diameter: number = 0.031;
  const top: number = half - 0.017;
  const handleSpan: number = 0.11;
  const wood: string = "#b7854d";
  builder.rod(
    "shaft",
    diameter / 2,
    AutoMovieEngineVector3.create(shoulder, 0, 0),
    AutoMovieEngineVector3.create(top, 0, 0),
    {
      color: wood,
    },
  );
  builder.rod(
    "top-grip",
    0.017,
    AutoMovieEngineVector3.create(top, 0, -handleSpan / 2),
    AutoMovieEngineVector3.create(top, 0, handleSpan / 2),
    {
      color: "#5d3c25",
    },
  );
  drawPaddleBlade(
    builder,
    "blade",
    shoulder,
    -1,
    d.bladeLength,
    d.bladeWidth,
    0.003,
    wood,
  );
  gripPaddleBlade(
    builder,
    "shaftGrip",
    AutoMovieEngineVector3.create(shoulder + 0.24, 0, 0),
    AutoMovieEngineVector3.create(1, 0, 0),
    diameter,
    0.14,
  );
  gripPaddleBlade(
    builder,
    "topGrip",
    AutoMovieEngineVector3.create(top, 0, 0),
    AutoMovieEngineVector3.create(0, 0, 1),
    0.034,
    handleSpan,
    AutoMovieEngineVector3.create(1, 0, 0),
  );
  tipPaddleBlade(builder, "bladeTip", -half, -1, d.bladeWidth);
  return { success: true, value: builder.build(d.mass) };
}
