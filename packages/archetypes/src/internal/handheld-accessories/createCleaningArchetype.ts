import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeCleaning } from "../../props/AutoMovieArchetypeCleaning";
import { CLEANING_BANDS } from "./CLEANING_BANDS";
import { CLEANING_UNITS } from "./CLEANING_UNITS";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";

/** A thing a hand wipes or scrubs with: a cloth folded flat or a sponge. */
export function createCleaningArchetype(
  params: AutoMovieArchetypeCleaning.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeCleaning.Affordance,
  AutoMovieArchetypeCleaning.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeCleaning.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeCleaning.Dimension>(
      "cleaning",
      CLEANING_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeCleaning.Kind = params.kind;
  if (!Object.hasOwn(CLEANING_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, CLEANING_BANDS);
  const d: Record<AutoMovieArchetypeCleaning.Dimension, number> =
    draw.dimensions(CLEANING_BANDS[kind]);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeCleaning.Affordance,
    AutoMovieArchetypeCleaning.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: kind === "cloth" ? "fabric" : "foam",
    id: params.id,
    name: kind,
    draw,
  });
  builder.box(
    kind,
    AutoMovieEngineVector3.create(d.width, d.thickness, d.length),
    AutoMovieEngineVector3.create(0, d.thickness / 2, 0),
    { color: kind === "cloth" ? "#4f86c6" : "#f2d24b" },
  );
  builder.affordance({
    id: "grip",
    kind: "handle",
    symmetry: "none",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, d.thickness / 2, 0),
    ),
    extent: null,
    grip: kind === "cloth" ? "precision" : "power",
    aperture: d.thickness,
  });
  builder.affordance({
    id: "face",
    kind: "surface",
    direction: "normal",
    frame: AutoMovieArchetypeFrame.facing(
      AutoMovieEngineVector3.create(0, 0, 0),
      AutoMovieEngineVector3.create(0, -1, 0),
      AutoMovieEngineVector3.create(1, 0, 0),
    ),
    extent: null,
    width: d.width,
    depth: d.length,
  });
  return { success: true, value: builder.build(d.mass) };
}
