import { AutoMovieEngineVector3 } from "@automovie/engine";
import type {
  IAutoMovieVector3,
  IAutoMovieArchetypeError,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeBox } from "../../props/AutoMovieArchetypeBox";
import { BOX_BANDS } from "./BOX_BANDS";
import { BOX_LOAD } from "./BOX_LOAD";
import { BOX_UNITS } from "./BOX_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Build a cardboard carton with two side contacts and a stacking face. */
export function createBoxArchetype(
  params: AutoMovieArchetypeBox.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeBox.Affordance,
  AutoMovieArchetypeBox.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeBox.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeBox.Dimension>(
      "box",
      BOX_UNITS,
      seed,
      params,
      errors,
    );
  const load: number = params.load ?? 0;
  if (!Number.isFinite(load) || load < 0 || load > BOX_LOAD)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "box",
      axis: "load",
      value: load,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: BOX_LOAD,
        unit: "kg",
      },
      reason: `${load} kg is more than a person lifts close to the body`,
      fix: "give a load of at most 25 kg, or split it over several boxes",
    }));
  const d: Record<AutoMovieArchetypeBox.Dimension, number> =
    draw.dimensions(BOX_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const width: number = d.width;
  const height: number = d.height;
  const depth: number = d.depth;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeBox.Affordance,
    AutoMovieArchetypeBox.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "paper",
    id: params.id,
    name: "cardboard box",
    draw,
  });
  builder.box(
    "box",
    AutoMovieEngineVector3.create(width, height, depth),
    AutoMovieEngineVector3.create(0, height / 2, 0),
    { color: "#b98d5b" },
  );
  for (const [id, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const) {
    const wall: number = (sign * width) / 2;
    const y: number = height / 2;
    if (params.sideHandles !== true) {
      builder.affordance({
        id,
        kind: "handle",
        symmetry: "none",
        frame: AutoMovieArchetypeFrame.facing(
          AutoMovieEngineVector3.create(wall, y, 0),
          AutoMovieEngineVector3.create(sign, 0, 0),
          AutoMovieEngineVector3.create(0, 0, 1),
        ),
        extent: null,
        grip: "two-hand",
        length: depth,
      });
      continue;
    }
    const center: number = wall + sign * 0.065;
    const radius: number = 0.018;
    const halfLength: number = 0.11;
    function point(x: number, z: number): IAutoMovieVector3 {
      return AutoMovieEngineVector3.create(x, y, z);
    }
    builder.rod(
      id + "-handle",
      radius,
      point(center, -halfLength),
      point(center, halfLength),
      { round: true, color: "#8e633c" },
    );
    for (const end of [-1, 1] as const) {
      const z: number = end * halfLength;
      builder.rod(
        id + "-handle-mount-" + end,
        0.012,
        point(wall, z),
        point(center, z),
        { color: "#8e633c" },
      );
    }
    builder.affordance({
      id,
      kind: "handle",
      symmetry: "round",
      frame: AutoMovieArchetypeFrame.facing(
        point(center, 0),
        AutoMovieEngineVector3.create(sign, 0, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      grip: "power",
      aperture: radius * 2,
      length: halfLength * 2,
    });
  }
  builder.affordance({
    id: "top",
    kind: "stack-top",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, 0),
    ),
    extent: [
      AutoMovieEngineVector3.create(-width / 2, 0, -depth / 2),
      AutoMovieEngineVector3.create(width / 2, 0, -depth / 2),
      AutoMovieEngineVector3.create(width / 2, 0, depth / 2),
      AutoMovieEngineVector3.create(-width / 2, 0, depth / 2),
    ],
  });
  builder.affordance({
    id: "front",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, height / 2, depth / 2),
      AutoMovieEngineVector3.create(0, 0, 1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width,
    depth: height,
  });
  return { success: true, value: builder.build(d.mass + load) };
}
