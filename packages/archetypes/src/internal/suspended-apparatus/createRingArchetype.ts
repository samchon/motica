import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeRing } from "../../gym/AutoMovieArchetypeRing";
import { RING_APRON } from "./RING_APRON";
import { RING_BANDS } from "./RING_BANDS";
import { RING_LEVELS } from "./RING_LEVELS";
import { RING_POST } from "./RING_POST";
import { RING_ROPE } from "./RING_ROPE";
import { RING_SIDES } from "./RING_SIDES";
import { RING_UNITS } from "./RING_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A boxing or kickboxing ring: a square raised platform with a corner post at
 * each corner and ropes along its four sides.
 */
export function createRingArchetype(
  params: AutoMovieArchetypeRing.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeRing.Affordance,
  AutoMovieArchetypeRing.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeRing.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeRing.Dimension>(
      "ring",
      RING_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeRing.Dimension, number> =
    draw.dimensions(RING_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeRing.Affordance,
    AutoMovieArchetypeRing.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "wood",
    id: params.id,
    name: "ring",
    draw,
  });
  const half: number = d.size / 2;
  const outer: number = d.size + 2 * RING_APRON;
  const floor: number = d.platform;
  builder.box(
    "platform",
    AutoMovieEngineVector3.create(outer, floor, outer),
    AutoMovieEngineVector3.create(0, floor / 2, 0),
    {
      color: "#3a3d42",
    },
  );
  const top: number = floor + d.topRope;
  for (const [id, x, z] of [
    ["corner1", half, half],
    ["corner2", -half, half],
    ["corner3", -half, -half],
    ["corner4", half, -half],
  ] as const) {
    builder.rod(
      `${id}Post`,
      RING_POST / 2,
      AutoMovieEngineVector3.create(x, floor, z),
      AutoMovieEngineVector3.create(x, top, z),
      {
        color: "#c9ccd1",
      },
    );
    builder.affordance({
      id,
      kind: "surface",
      frame: AutoMovieArchetypeFrame.upright(
        AutoMovieEngineVector3.create(x, top, z),
      ),
      extent: null,
    });
  }
  const highest: number = Math.max(...RING_LEVELS);
  for (const [index, height] of RING_LEVELS.entries()) {
    const level: number = index + 1;
    const y: number = floor + (d.topRope * height) / highest;
    for (const side of RING_SIDES) {
      const along: boolean = side === "north" || side === "south";
      const sign: number = side === "north" || side === "east" ? 1 : -1;
      const from: IAutoMovieVector3 = along
        ? AutoMovieEngineVector3.create(-half, y, sign * half)
        : AutoMovieEngineVector3.create(sign * half, y, -half);
      const to: IAutoMovieVector3 = along
        ? AutoMovieEngineVector3.create(half, y, sign * half)
        : AutoMovieEngineVector3.create(sign * half, y, half);
      builder.rod(`${side}Rope${level}`, RING_ROPE / 2, from, to, {
        color: "#b22222",
      });
    }
  }
  for (const [side, id] of [
    ["north", "northRope"],
    ["south", "southRope"],
    ["east", "eastRope"],
    ["west", "westRope"],
  ] as const) {
    const along: boolean = side === "north" || side === "south";
    const sign: number = side === "north" || side === "east" ? 1 : -1;
    const at: IAutoMovieVector3 = along
      ? AutoMovieEngineVector3.create(0, top, sign * half)
      : AutoMovieEngineVector3.create(sign * half, top, 0);
    builder.affordance({
      id,
      kind: "bar",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        at,
        along
          ? AutoMovieEngineVector3.create(0, 0, -sign)
          : AutoMovieEngineVector3.create(-sign, 0, 0),
        along
          ? AutoMovieEngineVector3.create(1, 0, 0)
          : AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      grip: "power",
      aperture: RING_ROPE,
      length: d.size,
    });
  }
  builder.affordance({
    id: "canvas",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, floor, 0),
    ),
    extent: null,
    width: d.size,
    depth: d.size,
  });
  return { success: true, value: builder.build(d.mass) };
}
