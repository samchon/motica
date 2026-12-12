import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import type { AutoMovieArchetypeLoad } from "../../furniture/AutoMovieArchetypeLoad";
import { LOAD_BANDS } from "../load-models/LOAD_BANDS";
import { LOAD_CONTENTS } from "../load-models/LOAD_CONTENTS";
import { LOAD_UNITS } from "../load-models/LOAD_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** Build a floor-standing rectangular load with its length along X. */
export function createLoadArchetype(
  params: AutoMovieArchetypeLoad.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeLoad.Affordance,
  AutoMovieArchetypeLoad.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeLoad.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeLoad.Dimension>(
      "load",
      LOAD_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeLoad.Kind = params.kind;
  if (!Object.hasOwn(LOAD_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, LOAD_BANDS);
  const d: Record<AutoMovieArchetypeLoad.Dimension, number> = draw.dimensions(
    LOAD_BANDS[kind],
    LOAD_BANDS,
  );
  const load: number = params.load ?? 0;
  const most: number = kind === "sack" ? 0 : LOAD_CONTENTS;
  if (!Number.isFinite(load) || load < 0 || load > most)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "load",
      axis: "load",
      value: load,
      feasible: {
        kind: "range",
        minimum: 0,
        maximum: most,
        unit: "kg",
      },
      reason:
        kind === "sack"
          ? "a sack already represents its full mass"
          : `contents mass must be between 0 and ${most} kg`,
      fix:
        kind === "sack"
          ? "omit load or set it to zero"
          : `set load to a number between 0 and ${most} kg`,
    }));
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const {
    length,
    height,
    depth,
  }: Record<AutoMovieArchetypeLoad.Dimension, number> = d;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeLoad.Affordance,
    AutoMovieArchetypeLoad.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: kind === "sack" ? "soft" : "wood",
    id: params.id,
    name: kind,
    draw,
  });
  builder.box(
    kind,
    AutoMovieEngineVector3.create(length, height, depth),
    AutoMovieEngineVector3.create(0, height / 2, 0),
    { color: kind === "crate" ? "#8a8f96" : "#c9bfa5" },
  );

  // A hand at each end: at a crate's grip hole under its top lip, or closed on a sack's end at half its thickness.
  const hold: number = kind === "crate" ? height - 0.03 : height / 2;
  for (const [id, sign] of [
    ["left", 1],
    ["right", -1],
  ] as const)
    builder.affordance({
      id,
      kind: "handle",
      symmetry: "none",
      frame: AutoMovieArchetypeFrame.facing(
        AutoMovieEngineVector3.create((sign * length) / 2, hold, 0),
        AutoMovieEngineVector3.create(sign, 0, 0),
        AutoMovieEngineVector3.create(0, 0, 1),
      ),
      extent: null,
      grip: "two-hand",
      length: kind === "crate" ? 0.12 : depth,
    });
  builder.affordance({
    id: "top",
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
  return { success: true, value: builder.build(d.mass + load) };
}
