import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeAxillaryCrutch } from "../../props/AutoMovieArchetypeAxillaryCrutch";
import { AXILLARY_CRUTCH_BANDS } from "./AXILLARY_CRUTCH_BANDS";
import { AXILLARY_CRUTCH_GRIP } from "./AXILLARY_CRUTCH_GRIP";
import { AXILLARY_CRUTCH_GRIP_LENGTH } from "./AXILLARY_CRUTCH_GRIP_LENGTH";
import { AXILLARY_CRUTCH_PAD_DEPTH } from "./AXILLARY_CRUTCH_PAD_DEPTH";
import { AXILLARY_CRUTCH_PAD_HEIGHT } from "./AXILLARY_CRUTCH_PAD_HEIGHT";
import { AXILLARY_CRUTCH_PAD_WIDTH } from "./AXILLARY_CRUTCH_PAD_WIDTH";
import { AXILLARY_CRUTCH_UNITS } from "./AXILLARY_CRUTCH_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * An axillary (underarm) crutch: a shaft from its rubber tip to its underarm
 * pad, with a handgrip across it where the hand bears the body's weight.
 */
export function createAxillaryCrutchArchetype(
  params: AutoMovieArchetypeAxillaryCrutch.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeAxillaryCrutch.Affordance,
  AutoMovieArchetypeAxillaryCrutch.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeAxillaryCrutch.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeAxillaryCrutch.Dimension>(
      "axillaryCrutch",
      AXILLARY_CRUTCH_UNITS,
      seed,
      params,
      errors,
    );
  const d: Record<AutoMovieArchetypeAxillaryCrutch.Dimension, number> =
    draw.dimensions(AXILLARY_CRUTCH_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const length: number = d.length;
  const r: number = d.diameter / 2;
  const grip: number = AXILLARY_CRUTCH_GRIP * length;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeAxillaryCrutch.Affordance,
    AutoMovieArchetypeAxillaryCrutch.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: "axillary crutch",
    draw,
  });
  builder.rod(
    "shaft",
    r,
    AutoMovieEngineVector3.create(0, 0, 0),
    AutoMovieEngineVector3.create(0, length - AXILLARY_CRUTCH_PAD_HEIGHT, 0),
    { color: "#b8bcc2" },
  );
  builder.rod(
    "handgrip",
    r,
    AutoMovieEngineVector3.create(0, grip, -AXILLARY_CRUTCH_GRIP_LENGTH / 2),
    AutoMovieEngineVector3.create(0, grip, AXILLARY_CRUTCH_GRIP_LENGTH / 2),
    { color: "#2c2f33" },
  );
  builder.box(
    "pad",
    AutoMovieEngineVector3.create(
      AXILLARY_CRUTCH_PAD_DEPTH,
      AXILLARY_CRUTCH_PAD_HEIGHT,
      AXILLARY_CRUTCH_PAD_WIDTH,
    ),
    AutoMovieEngineVector3.create(
      0,
      length - AXILLARY_CRUTCH_PAD_HEIGHT / 2,
      0,
    ),
    { color: "#3a3d42" },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, grip, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(0, 0, 1),
    ),
    extent: null,
    grip: "power",
    aperture: 2 * r,
    length: AXILLARY_CRUTCH_GRIP_LENGTH,
  });
  builder.affordance({
    id: "tip",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
  });
  builder.affordance({
    id: "pad",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, length, 0),
    ),
    extent: null,
    width: AXILLARY_CRUTCH_PAD_DEPTH,
    depth: AXILLARY_CRUTCH_PAD_WIDTH,
  });
  return { success: true, value: builder.build(d.mass) };
}
