import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetypeSwing } from "../../architecture/AutoMovieArchetypeSwing";
import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { createArchetypeError } from "../seeded-parameters/createArchetypeError";
import { SWING_BANDS } from "./SWING_BANDS";
import { SWING_UNITS } from "./SWING_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * A playground swing: a crossbeam on two posts and a seat hung on two chains
 * from the beam's pivot axis.
 */
export function createSwingArchetype(
  params: AutoMovieArchetypeSwing.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeSwing.Affordance,
  AutoMovieArchetypeSwing.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeSwing.Dimension> =
    new AutoMovieArchetypeDrawSession("swing", SWING_UNITS, seed, params, errors);
  const {
    pivot,
    clearance,
    seatWidth,
    grip,
    mass,
  }: Record<AutoMovieArchetypeSwing.Dimension, number> = draw.dimensions(
    SWING_BANDS,
  );
  if (pivot - clearance <= grip)
    errors.push(createArchetypeError({
      kind: "parameter",
      archetype: "swing",
      axis: "pivot",
      value: pivot,
      feasible: {
        kind: "range",
        minimum: clearance + grip,
        maximum: null,
        open: "minimum",
        unit: "m",
      },
      reason: "the seat must hang below the chain grips under the beam",
      fix: "raise the beam or lower the seat clearance",
    }));
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeSwing.Affordance,
    AutoMovieArchetypeSwing.Dimension
  > = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "swing",
    material: "steel",
    draw,
  });
  const span: number = seatWidth + 0.6;
  for (const side of [-1, 1] as const)
    builder.rod(
      side < 0 ? "rightPost" : "leftPost",
      0.04,
      AutoMovieEngineVector3.create((side * span) / 2, 0, 0),
      AutoMovieEngineVector3.create((side * span) / 2, pivot, 0),
      { color: "#2d6a4f" },
    );
  builder.rod(
    "beam",
    0.05,
    AutoMovieEngineVector3.create(-span / 2, pivot, 0),
    AutoMovieEngineVector3.create(span / 2, pivot, 0),
    { color: "#2d6a4f" },
  );
  builder.affordance({
    id: "ground",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, 0, 0),
    ),
    extent: null,
    width: span,
    depth: 2 * pivot,
  });
  return { success: true, value: builder.build(mass) };
}
