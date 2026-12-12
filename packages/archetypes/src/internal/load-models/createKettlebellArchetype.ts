import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeKettlebell } from "../../gym/AutoMovieArchetypeKettlebell";
import { KETTLEBELL_BANDS } from "./KETTLEBELL_BANDS";
import { KETTLEBELL_UNITS } from "./KETTLEBELL_UNITS";
import { KETTLEBELL_WINDOW } from "./KETTLEBELL_WINDOW";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/**
 * A kettlebell: a round body with a handle looped over its top, held in one
 * hand or both.
 */
export function createKettlebellArchetype(
  params: AutoMovieArchetypeKettlebell.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeKettlebell.Affordance,
  AutoMovieArchetypeKettlebell.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeKettlebell.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeKettlebell.Dimension>(
      "kettlebell",
      KETTLEBELL_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeKettlebell.Kind =
    params.kind ?? "competition";
  if (!Object.hasOwn(KETTLEBELL_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, KETTLEBELL_BANDS);
  const d: Partial<Record<AutoMovieArchetypeKettlebell.Dimension, number>> =
    draw.dimensions(KETTLEBELL_BANDS[kind], KETTLEBELL_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const body: number = d.diameter! / 2;
  const slim: number = d.handleDiameter! / 2;
  const top: number = d.height! - slim;
  const half: number = KETTLEBELL_WINDOW / 2 + slim;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeKettlebell.Affordance,
    AutoMovieArchetypeKettlebell.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: "kettlebell",
    draw,
  });
  builder.ball("body", body, AutoMovieEngineVector3.create(0, body, 0), {
    color: "#2c2f33",
  });
  builder.rod(
    "handle",
    slim,
    AutoMovieEngineVector3.create(-half, top, 0),
    AutoMovieEngineVector3.create(half, top, 0),
    { color: "#b8bcc2" },
  );
  for (const side of [1, -1] as const)
    builder.rod(
      side === 1 ? "horn-left" : "horn-right",
      slim,
      AutoMovieEngineVector3.create(side * half, top, 0),
      AutoMovieEngineVector3.create(side * half, body, 0),
      { color: "#b8bcc2" },
    );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, top, 0),
      AutoMovieEngineVector3.create(0, 1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    aperture: d.handleDiameter!,
    length: KETTLEBELL_WINDOW,
  });
  return { success: true, value: builder.build(d.mass!) };
}
