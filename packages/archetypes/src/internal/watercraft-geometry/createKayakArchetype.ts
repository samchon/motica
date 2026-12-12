import {
  AutoMovieEngineQuaternion,
  AutoMovieEngineVector3,
} from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeKayak } from "../../vehicles/AutoMovieArchetypeKayak";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { KAYAK_BANDS } from "./KAYAK_BANDS";
import { KAYAK_FLOOR } from "./KAYAK_FLOOR";
import { KAYAK_POLYMER } from "./KAYAK_POLYMER";
import { KAYAK_UNITS } from "./KAYAK_UNITS";
import type { KayakBuilder } from "./KayakBuilder";
import { braceKayak } from "./braceKayak";
import { hullKayak } from "./hullKayak";

/**
 * Build a sit-inside kayak with an open cockpit and fixed footbraces.
 *
 * @param params Optional scene ID and values equal to the fixed figures in
 *   `KAYAK_BANDS`.
 * @param seed Draws within each free dimension's band. Omit for midpoints.
 * @returns The kayak or independent invalid-dimension findings.
 */
export function createKayakArchetype(
  params: AutoMovieArchetypeKayak.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeKayak.Affordance,
  AutoMovieArchetypeKayak.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeKayak.Dimension> =
    new AutoMovieArchetypeDrawSession("kayak", KAYAK_UNITS, seed, params, errors);
  const dimensions: Record<AutoMovieArchetypeKayak.Dimension, number> =
    draw.dimensions(KAYAK_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: KayakBuilder = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "plastic",
    name: "sit-inside kayak",
    id: params.id,
    draw,
  });
  hullKayak(builder, dimensions);
  const seat: IAutoMovieVector3 = AutoMovieEngineVector3.create(
    0,
    KAYAK_FLOOR + 0.094,
    -0.29,
  );
  const seatDepth: number = 0.32;
  const seatWidth: number = 0.39;
  builder.box(
    "seat-pan",
    AutoMovieEngineVector3.create(seatWidth, 0.058, seatDepth),
    { ...seat, y: seat.y - 0.029 },
    {
      color: KAYAK_POLYMER,
    },
  );
  builder.box(
    "seat-back",
    AutoMovieEngineVector3.create(seatWidth * 0.84, 0.17, 0.064),
    AutoMovieEngineVector3.create(
      0,
      seat.y + 0.062,
      seat.z - seatDepth * 0.48,
    ),
    {
      color: KAYAK_POLYMER,
      rotation: AutoMovieEngineQuaternion.prepareAxisAngle(
        AutoMovieEngineVector3.create(1, 0, 0),
)(
        -9,
      ),
    },
  );
  builder.affordance({
    id: "seat",
    kind: "seat",
    frame: AutoMovieArchetypeFrame.upright({
      ...seat,
      z: seat.z + seatDepth / 2,
    }),
    extent: null,
    width: seatWidth,
    depth: seatDepth,
  });
  for (const [name, sign] of [
    ["leftFoot", 1],
    ["rightFoot", -1],
  ] as const)
    braceKayak(builder, name, sign);
  return { success: true, value: builder.build(dimensions.mass) };
}
