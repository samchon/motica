import { AutoMovieEngineVector3 } from "@automovie/engine";

import { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import { AutoMovieArchetypeFrame } from "../../core/AutoMovieArchetypeFrame";
import type { AutoMovieArchetypeExerciseMat } from "../../gym/AutoMovieArchetypeExerciseMat";
import { EXERCISE_MAT_BANDS } from "./EXERCISE_MAT_BANDS";
import { EXERCISE_MAT_SIZES } from "./EXERCISE_MAT_SIZES";
import { EXERCISE_MAT_UNITS } from "./EXERCISE_MAT_UNITS";
import type { IExerciseMatSize } from "./IExerciseMatSize";
import { refuseArchetypeVariant } from "../seeded-parameters/refuseArchetypeVariant";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";

/**
 * An exercise mat laid on the floor: a thin yoga mat or a thicker gym mat.
 *
 * It lies flat, centred over the origin, its length along `Z`. `surface` is its
 * top, where a body lies, kneels or stands for a floor exercise.
 *
 * @param params The kind, a yoga mat's length and any dimension the author
 *   fixes.
 * @param seed The seed that draws a yoga mat's length when it is not given and
 *   every dimension left free inside its band; absent, the first length and
 *   the middle of each band.
 * @returns The mat.
 * @throws {IAutoMovieArchetypeError} For a length Manduka does not list with
 *   a mass, or one named for a gym mat, a fixed dimension outside its band, or
 *   one only the other kind has.
 */
export function createExerciseMat(
  params: AutoMovieArchetypeExerciseMat.IParams,
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeExerciseMat.Affordance,
  AutoMovieArchetypeExerciseMat.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeExerciseMat.Dimension> =
    new AutoMovieArchetypeDrawSession<AutoMovieArchetypeExerciseMat.Dimension>(
      "exerciseMat",
      EXERCISE_MAT_UNITS,
      seed,
      params,
      errors,
    );
  const kind: AutoMovieArchetypeExerciseMat.Kind = params.kind;
  if (!Object.hasOwn(EXERCISE_MAT_BANDS, kind))
    return refuseArchetypeVariant(draw.archetype, "kind", kind, EXERCISE_MAT_BANDS);
  const size: IExerciseMatSize =
    draw.model<AutoMovieArchetypeExerciseMat.Size>(
      "size",
      params.size,
      EXERCISE_MAT_SIZES[kind],
    );
  const d: Partial<Record<AutoMovieArchetypeExerciseMat.Dimension, number>> = {
    ...draw.dimensions(EXERCISE_MAT_BANDS[kind], EXERCISE_MAT_BANDS),
    ...size.figures,
  };
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const length: number = d.length!;
  const width: number = d.width!;
  const thickness: number = d.thickness!;
  const builder: AutoMovieArchetypeBuilder<
    AutoMovieArchetypeExerciseMat.Affordance,
    AutoMovieArchetypeExerciseMat.Dimension
  > = new AutoMovieArchetypeBuilder({
    material: "foam",
    id: params.id,
    name: size.name === undefined ? `${kind} mat` : `${kind} mat ${size.name}`,
    draw,
  });
  builder.box(
    "mat",
    AutoMovieEngineVector3.create(width, thickness, length),
    AutoMovieEngineVector3.create(0, thickness / 2, 0),
    { color: kind === "yoga" ? "#6a5acd" : "#2c2f33" },
  );
  builder.affordance({
    id: "surface",
    kind: "surface",
    frame: AutoMovieArchetypeFrame.upright(
      AutoMovieEngineVector3.create(0, thickness, 0),
    ),
    extent: null,
    width,
    depth: length,
  });
  return { success: true, value: builder.build(d.mass!) };
}
