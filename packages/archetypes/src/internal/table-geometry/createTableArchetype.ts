import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeTable } from "../../furniture/AutoMovieArchetypeTable";
import { TABLE_ALTAR_PEDESTAL } from "./TABLE_ALTAR_PEDESTAL";
import { TABLE_BANDS } from "./TABLE_BANDS";
import { TABLE_COUNTER_OVERHANG } from "./TABLE_COUNTER_OVERHANG";
import { TABLE_LEG_INSET } from "./TABLE_LEG_INSET";
import { TABLE_LEG_RADIUS } from "./TABLE_LEG_RADIUS";
import { TABLE_PUPIL_TOP } from "./TABLE_PUPIL_TOP";
import { TABLE_SIZES } from "./TABLE_SIZES";
import { TABLE_UNITS } from "./TABLE_UNITS";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/** Creates a table or counter with its physical top and contact frames. */
export function createTableArchetype(
  params: AutoMovieArchetypeTable.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeTable.Affordance,
  AutoMovieArchetypeTable.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeTable.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeTable.Dimension>(
      "table",
      TABLE_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeTable.Kind = params.kind;
  if (!Object.hasOwn(TABLE_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, TABLE_BANDS);
  const d: Partial<Record<AutoMovieArchetypeTable.Dimension, number>> =
    draw.dimensions(TABLE_BANDS[kind], TABLE_BANDS);
  // A service counter's length and a pupil desk's height are one of the sizes their sheets list, never a value between two.
  const size: ICreateTableSize = draw.model(
    "size",
    params.size,
    TABLE_SIZES[kind],
  );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const sized: Partial<Record<AutoMovieArchetypeTable.Dimension, number>> = {
    ...d,
    ...size.figures,
  };
  const height: number = sized.height!;
  const length: number = sized.length!;
  const depth: number = sized.depth!;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeTable.Affordance,
    AutoMovieArchetypeTable.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "wood",
    id: params.id,
    name: NAMES[kind],
    draw,
  });
  const slab: number = kind === "pupilDesk" ? TABLE_PUPIL_TOP : 0.04;
  builder.box(
    "top",
    AutoMovieEngineVector3.create(length, slab, depth),
    AutoMovieEngineVector3.create(0, height - slab / 2, 0),
    { color: "#a9825a" },
  );
  if (kind === "altar") {
    // Two pedestals under the top's ends, each standing the legs' inset in from its end.
    const wide: number = length * TABLE_ALTAR_PEDESTAL.width;
    const deep: number = depth * TABLE_ALTAR_PEDESTAL.depth;
    for (const [name, sx] of [
      ["pedestal-left", 1],
      ["pedestal-right", -1],
    ] as const)
      builder.box(
        name,
        AutoMovieEngineVector3.create(wide, height - slab, deep),
        AutoMovieEngineVector3.create(
          sx * (length / 2 - TABLE_LEG_INSET - wide / 2),
          (height - slab) / 2,
          0,
        ),
        { color: "#a9825a" },
      );
  } else if (
    kind === "counter" ||
    kind === "bar" ||
    kind === "serviceCounter"
  ) {
    const overhang: number =
      kind === "bar" ? KNEE : TABLE_COUNTER_OVERHANG;
    builder.box(
      "base",
      AutoMovieEngineVector3.create(length, height - slab, depth - overhang),
      AutoMovieEngineVector3.create(0, (height - slab) / 2, -overhang / 2),
      { color: "#d9d5cc", density: 0.3 },
    );
  } else
    for (const [name, sx, sz] of [
      ["leg-front-left", 1, 1],
      ["leg-front-right", -1, 1],
      ["leg-back-left", 1, -1],
      ["leg-back-right", -1, -1],
    ] as const)
      builder.rod(
        name,
        TABLE_LEG_RADIUS,
        AutoMovieEngineVector3.create(
          sx * (length / 2 - TABLE_LEG_INSET),
          0,
          sz * (depth / 2 - TABLE_LEG_INSET),
        ),
        AutoMovieEngineVector3.create(
          sx * (length / 2 - TABLE_LEG_INSET),
          height - slab,
          sz * (depth / 2 - TABLE_LEG_INSET),
        ),
        { color: "#a9825a" },
      );

  builder.affordance({
    id: "top",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, 0),
    ),
    extent: null,
    width: length,
    depth,
  });
  builder.affordance({
    id: "stack",
    kind: "stack-top",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, height, 0),
    ),
    extent: [
      AutoMovieEngineVector3.create(-length / 2, 0, -depth / 2),
      AutoMovieEngineVector3.create(length / 2, 0, -depth / 2),
      AutoMovieEngineVector3.create(length / 2, 0, depth / 2),
      AutoMovieEngineVector3.create(-length / 2, 0, depth / 2),
    ],
  });

  // Each edge of the top: the edge along the affordance's +X, +Z out from the table.
  for (const [id, x, z, span] of [
    ["front", 0, 1, length],
    ["back", 0, -1, length],
    ["left", 1, 0, depth],
    ["right", -1, 0, depth],
  ] as const)
    builder.affordance({
      id,
      kind: "ledge",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create(
          (x * length) / 2,
          height,
          (z * depth) / 2,
        ),
        AutoMovieEngineVector3.create(0, 1, 0),
        AutoMovieEngineVector3.create(z, 0, -x),
      ),
      extent: null,
      length: span,
    });
  return { success: true, value: builder.build(d.mass!) };
}

/**
 * The readable name of each kind.
 */
const NAMES: Readonly<Record<AutoMovieArchetypeTable.Kind, string>> = {
  dining: "dining table",
  desk: "desk",
  counter: "counter",
  coffee: "coffee table",
  bar: "bar counter",
  serviceCounter: "service counter",
  workbench: "workbench",
  pupilDesk: "pupil desk",
  altar: "altar",
};

/**
 * A bar counter's knee space under its top's front, metres: NKBA Guideline 9's
 * 12 in (305 mm) for a 42 in counter.
 */
const KNEE: number = 0.305;

interface ICreateTableSize {
  figures: Readonly<Partial<Record<AutoMovieArchetypeTable.Dimension, number>>>;
}
