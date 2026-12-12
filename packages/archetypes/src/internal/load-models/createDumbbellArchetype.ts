import { AutoMovieEngineVector3 } from "@automovie/engine";

import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDensity } from "../../core/AutoMovieArchetypeDensity";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeDumbbell } from "../../gym/AutoMovieArchetypeDumbbell";
import { DUMBBELL_BANDS } from "./DUMBBELL_BANDS";
import { DUMBBELL_SQUAT } from "./DUMBBELL_SQUAT";
import { DUMBBELL_UNITS } from "./DUMBBELL_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** A dumbbell: a short handle with a steel head at each end, held in one hand. */
export function createDumbbellArchetype(
  params: AutoMovieArchetypeDumbbell.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeDumbbell.Affordance,
  AutoMovieArchetypeDumbbell.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeDumbbell.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeDumbbell.Dimension>(
      "dumbbell",
      DUMBBELL_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeDumbbell.Kind = params.kind ?? "fixed";
  if (!Object.hasOwn(DUMBBELL_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, DUMBBELL_BANDS);
  const d: Record<AutoMovieArchetypeDumbbell.Dimension, number> =
    draw.dimensions(DUMBBELL_BANDS[kind], DUMBBELL_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const half: number = d.handle / 2;
  const slim: number = d.diameter / 2;

  // Each head's radius from its share of the mass: a cylinder of steel as
  // thick as SQUAT radii.
  const steel: number =
    Math.max(
      0,
      d.mass -
        AutoMovieArchetypeDensity.STEEL * Math.PI * slim * slim * d.handle,
    ) / 2;
  const radius: number = Math.max(
    slim,
    Math.cbrt(
      steel /
        (AutoMovieArchetypeDensity.STEEL * Math.PI * DUMBBELL_SQUAT),
    ),
  );
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeDumbbell.Affordance,
    AutoMovieArchetypeDumbbell.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "steel",
    id: params.id,
    name: "dumbbell",
    draw,
  });
  builder.rod(
    "handle",
    slim,
    AutoMovieEngineVector3.create(-half, 0, 0),
    AutoMovieEngineVector3.create(half, 0, 0),
    { color: "#b8bcc2" },
  );
  for (const side of [1, -1] as const)
    builder.rod(
      side === 1 ? "head-left" : "head-right",
      radius,
      AutoMovieEngineVector3.create(side * half, 0, 0),
      AutoMovieEngineVector3.create(
        side * (half + DUMBBELL_SQUAT * radius),
        0,
        0,
      ),
      { color: "#2c2f33" },
    );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "round",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, 0, -1),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    grip: "power",
    aperture: d.diameter,
    length: d.handle,
  });
  return { success: true, value: builder.build(d.mass) };
}
