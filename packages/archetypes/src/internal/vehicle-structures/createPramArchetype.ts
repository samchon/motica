import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypePram } from "../../vehicles/AutoMovieArchetypePram";
import { PRAM_BANDS } from "./PRAM_BANDS";
import { PRAM_CLEARANCE } from "./PRAM_CLEARANCE";
import { PRAM_DEPTH } from "./PRAM_DEPTH";
import { PRAM_FLOOR } from "./PRAM_FLOOR";
import { PRAM_GRIP } from "./PRAM_GRIP";
import { PRAM_REACH } from "./PRAM_REACH";
import { PRAM_UNITS } from "./PRAM_UNITS";
import { PRAM_WHEEL } from "./PRAM_WHEEL";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A pram (a baby carriage): a bassinet on a four-wheeled chassis, pushed by a
 * bar at its back.
 *
 * @param params Any free dimension fixed to a value inside its band.
 * @param seed Draws within each free dimension's band. Omit for midpoints.
 * @returns The pram.
 * @throws {IAutoMovieArchetypeError} For a fixed dimension outside its band.
 */
export function createPramArchetype(
  params: AutoMovieArchetypePram.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypePram.Affordance,
  AutoMovieArchetypePram.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypePram.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypePram.Dimension>(
      "pram",
      PRAM_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypePram.Dimension, number> =
    draw.dimensions(PRAM_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypePram.Affordance,
    AutoMovieArchetypePram.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: "pram",
    draw,
  });
  const wheel: number = PRAM_WHEEL.rear;
  const hx: number = d.width / 2;
  const hz: number = (d.length - PRAM_REACH) / 2;
  for (const [id, x, z, radius] of [
    ["frontLeftWheel", hx, hz, PRAM_WHEEL.front],
    ["frontRightWheel", -hx, hz, PRAM_WHEEL.front],
    ["backLeftWheel", hx, -hz, PRAM_WHEEL.rear],
    ["backRightWheel", -hx, -hz, PRAM_WHEEL.rear],
  ] as const)
    builder.rod(
      id,
      radius,
      AutoMovieEngineVector3.create(x - 0.015, radius, z),
      AutoMovieEngineVector3.create(x + 0.015, radius, z),
      {
        color: "#1d1f22",
      },
    );
  const floor: number = 2 * wheel + PRAM_CLEARANCE;
  builder.box(
    "bassinet",
    AutoMovieEngineVector3.create(d.width - 0.06, PRAM_DEPTH, 2 * hz),
    AutoMovieEngineVector3.create(0, floor + PRAM_DEPTH / 2, 0),
    {
      color: "#3a4a6b",
    },
  );
  // The push rods from the bassinet's back up and back to the bar.
  const back: number = -hz - PRAM_REACH;
  for (const [id, x] of [
    ["leftPushRod", hx - 0.05],
    ["rightPushRod", -hx + 0.05],
  ] as const)
    builder.rod(
      id,
      PRAM_GRIP / 2,
      AutoMovieEngineVector3.create(x, floor + PRAM_DEPTH, -hz),
      AutoMovieEngineVector3.create(x, d.handleHeight, back),
      {
        color: "#8a8d91",
      },
    );
  builder.rod(
    "bar",
    PRAM_GRIP / 2,
    AutoMovieEngineVector3.create(-hx + 0.05, d.handleHeight, back),
    AutoMovieEngineVector3.create(hx - 0.05, d.handleHeight, back),
    {
      color: "#2c2f33",
    },
  );
  builder.affordance({
    id: "handle",
    kind: "bar",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.handleHeight, back),
    ),
    extent: null,
    grip: "power",
    aperture: PRAM_GRIP,
    length: d.width - 0.1,
  });
  builder.affordance({
    id: "bassinet",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, floor + PRAM_FLOOR, 0),
    ),
    extent: null,
    width: d.width - 0.1,
    depth: 2 * hz - 0.04,
  });
  return { success: true, value: builder.build(d.mass) };
}
