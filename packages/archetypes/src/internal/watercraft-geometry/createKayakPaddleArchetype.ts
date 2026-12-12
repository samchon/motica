import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { AutoMovieArchetypeKayakPaddle } from "../../vehicles/AutoMovieArchetypeKayakPaddle";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { KAYAK_PADDLE_BANDS } from "./KAYAK_PADDLE_BANDS";
import { KAYAK_PADDLE_UNITS } from "./KAYAK_PADDLE_UNITS";
import { drawPaddleBlade } from "./drawPaddleBlade";
import { gripPaddleBlade } from "./gripPaddleBlade";
import { tipPaddleBlade } from "./tipPaddleBlade";

/**
 * Build a straight kayak paddle with two non-feathered blades.
 *
 * @param params Optional scene ID and fixed values within each dimension's
 *   band.
 * @param seed Draws within each free dimension's band. Omit for midpoints.
 * @returns The paddle or independent invalid-dimension findings.
 */
export function createKayakPaddleArchetype(
  params: AutoMovieArchetypeKayakPaddle.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeKayakPaddle.Affordance,
  AutoMovieArchetypeKayakPaddle.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeKayakPaddle.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "kayakPaddle",
      KAYAK_PADDLE_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeKayakPaddle.Dimension, number> =
    draw.dimensions(KAYAK_PADDLE_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeKayakPaddle.Affordance,
    AutoMovieArchetypeKayakPaddle.Dimension
  > = new AutoMovieArchetypeBuilder({
    name: "kayak paddle",
    material: "composite",
    acoustic: "plastic",
    id: params.id,
    draw,
  });
  const half: number = d.length / 2;
  const shoulder: number = half - d.bladeLength;

  // The shaft's 29 mm diameter is authored.
  const diameter: number = 0.029;
  builder.rod(
    "shaft",
    diameter / 2,
    AutoMovieEngineVector3.create(-shoulder, 0, 0),
    AutoMovieEngineVector3.create(shoulder, 0, 0),
    {
      color: "#353b40",
    },
  );
  for (const [side, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const) {
    drawPaddleBlade(
      builder,
      `${side}-blade`,
      sign * shoulder,
      sign,
      d.bladeLength,
      d.bladeWidth,
      0.011,
      "#e3af2b",
    );
    gripPaddleBlade(
      builder,
      `${side}Grip`,
      AutoMovieEngineVector3.create(sign * 0.27, 0, 0),
      AutoMovieEngineVector3.create(-sign, 0, 0),
      diameter,
      0.15,
    );
    tipPaddleBlade(builder, `${side}Tip`, sign * half, sign, d.bladeWidth);
  }
  return { success: true, value: builder.build(d.mass) };
}
