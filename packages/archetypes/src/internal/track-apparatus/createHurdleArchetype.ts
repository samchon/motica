import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import { AutoMovieArchetypeHurdle } from "../../sport/AutoMovieArchetypeHurdle";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** A track hurdle of a sprint or a 400 m hurdles race. */
export function createHurdleArchetype(
  params: AutoMovieArchetypeHurdle.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeHurdle.Affordance,
  AutoMovieArchetypeHurdle.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeHurdle.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeHurdle.Dimension>(
      "hurdle",
      AutoMovieArchetypeHurdle.UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeHurdle.Kind = params.kind;
  if (!Object.hasOwn(AutoMovieArchetypeHurdle.BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, AutoMovieArchetypeHurdle.BANDS);
  const d: Record<AutoMovieArchetypeHurdle.Dimension, number> =
    draw.dimensions(
      AutoMovieArchetypeHurdle.BANDS[kind],
      AutoMovieArchetypeHurdle.BANDS,
    );
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeHurdle.Affordance,
    AutoMovieArchetypeHurdle.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "composite",
    acoustic: "metal",
    id: params.id,
    name: "hurdle",
    draw,
  });
  for (const side of [-1, 1] as const) {
    const x: number = (side * (d.width - AutoMovieArchetypeHurdle.POST)) / 2;
    builder.box(
      side < 0 ? "leftFoot" : "rightFoot",
      AutoMovieEngineVector3.create(
        AutoMovieArchetypeHurdle.POST,
        AutoMovieArchetypeHurdle.POST,
        AutoMovieArchetypeHurdle.FOOT,
      ),
      AutoMovieEngineVector3.create(
        x,
        AutoMovieArchetypeHurdle.POST / 2,
        AutoMovieArchetypeHurdle.FOOT / 2,
      ),
      { color: "#2c2f33" },
    );
    builder.rod(
      side < 0 ? "leftUpright" : "rightUpright",
      AutoMovieArchetypeHurdle.POST / 2,
      AutoMovieEngineVector3.create(x, AutoMovieArchetypeHurdle.POST, 0),
      AutoMovieEngineVector3.create(
        x,
        d.height - AutoMovieArchetypeHurdle.BAR,
        0,
      ),
      { color: "#8a8d91" },
    );
  }
  builder.box(
    "bar",
    AutoMovieEngineVector3.create(
      d.width,
      AutoMovieArchetypeHurdle.BAR,
      AutoMovieArchetypeHurdle.BAR_DEPTH,
    ),
    AutoMovieEngineVector3.create(
      0,
      d.height - AutoMovieArchetypeHurdle.BAR / 2,
      0,
    ),
    { color: "#f2f2f2", density: 0.3 },
  );
  builder.affordance({
    id: "top",
    kind: "ledge",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(
        0,
        d.height,
        -AutoMovieArchetypeHurdle.BAR_DEPTH / 2,
      ),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(-1, 0, 0),
    ),
    extent: null,
    length: d.width,
  });
  builder.affordance({
    id: "bar",
    kind: "bar",
    symmetry: "half",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(
        0,
        d.height - AutoMovieArchetypeHurdle.BAR / 2,
        0,
      ),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    aperture: AutoMovieArchetypeHurdle.BAR_DEPTH,
    length: d.width,
  });
  return { success: true, value: builder.build(d.mass) };
}
