import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeHighChair } from "../../furniture/AutoMovieArchetypeHighChair";
import { HIGH_CHAIR_BANDS } from "./HIGH_CHAIR_BANDS";
import { HIGH_CHAIR_UNITS } from "./HIGH_CHAIR_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build a high chair with a seat shell, back and four splayed legs. */
export function createHighChairArchetype(
  params: AutoMovieArchetypeHighChair.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeHighChair.Affordance,
  AutoMovieArchetypeHighChair.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeHighChair.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeHighChair.Dimension>(
      "highChair",
      HIGH_CHAIR_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeHighChair.Dimension, number> =
    draw.dimensions(HIGH_CHAIR_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeHighChair.Affordance,
    AutoMovieArchetypeHighChair.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "plastic",
    id: params.id,
    name: "high chair",
    draw,
  });
  const seat: number = d.seatHeight;
  const half: ICreateHalf = {
    x: d.seatWidth / 2,
    z: d.seatDepth / 2,
  };
  const foot: ICreateFoot = {
    x: d.width / 2 - ESTIMATES.leg / 2,
    z: d.depth / 2 - ESTIMATES.leg / 2,
  };
  for (const [id, sx, sz] of [
    ["leg-1", 1, 1],
    ["leg-2", -1, 1],
    ["leg-3", 1, -1],
    ["leg-4", -1, -1],
  ] as const)
    builder.rod(
      id,
      ESTIMATES.leg / 2,
      AutoMovieEngineVector3.create(
        sx * foot.x,
        ESTIMATES.leg / 2,
        sz * foot.z,
      ),
      AutoMovieEngineVector3.create(
        sx * half.x,
        seat - ESTIMATES.shell,
        sz * half.z,
      ),
      { color: "#d9c7a7", round: true },
    );
  builder.box(
    "seat",
    AutoMovieEngineVector3.create(d.seatWidth, ESTIMATES.shell, d.seatDepth),
    AutoMovieEngineVector3.create(0, seat - ESTIMATES.shell / 2, 0),
    { color: "#f2f2f2" },
  );
  builder.box(
    "back",
    AutoMovieEngineVector3.create(
      d.seatWidth,
      d.height - seat,
      ESTIMATES.shell,
    ),
    AutoMovieEngineVector3.create(
      0,
      (d.height + seat) / 2,
      -half.z - ESTIMATES.shell / 2,
    ),
    { color: "#f2f2f2" },
  );
  builder.affordance({
    id: "seat",
    kind: "seat",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, seat, half.z),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: d.seatWidth,
    depth: d.seatDepth,
  });
  return { success: true, value: builder.build(d.mass) };
}

interface ICreateHalf {
  x: number;
  z: number;
}

interface ICreateFoot {
  x: number;
  z: number;
}

/**
 * The construction sizes no source read gives, metres, each an estimate no act
 * reads and no band declares: `leg`, a leg's diameter; `shell`, the seat
 * shell's thickness.
 */
const ESTIMATES: Readonly<IEstimates> = {
  leg: 0.025,
  shell: 0.02,
};

interface IEstimates {
  leg: number;
  shell: number;
}
