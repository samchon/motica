import type { AutoMovieArchetype } from "../../core/AutoMovieArchetype";
import { AutoMovieArchetypeBuilder } from "../../core/AutoMovieArchetypeBuilder";
import { AutoMovieArchetypeDrawSession } from "../../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeError } from "@automovie/interface";
import type { AutoMovieArchetypeDoubleScull } from "../../vehicles/AutoMovieArchetypeDoubleScull";
import { refusedArchetypeConstruction } from "../seeded-parameters/refusedArchetypeConstruction";
import { DOUBLE_SCULL_BANDS } from "./DOUBLE_SCULL_BANDS";
import { DOUBLE_SCULL_UNITS } from "./DOUBLE_SCULL_UNITS";
import type { DoubleScullBuilder } from "./DoubleScullBuilder";
import { shellDoubleScull } from "./shellDoubleScull";
import { stationDoubleScull } from "./stationDoubleScull";

/**
 * Build a two-station racing shell with four articulated sculls.
 *
 * @param params Optional scene ID and values equal to the figures in
 *   `DOUBLE_SCULL_BANDS`.
 * @param seed Draws within each free dimension's band. Omit for midpoints.
 * @returns The shell or every independently invalid fixed dimension.
 */
export function createDoubleScullArchetype(
  params: AutoMovieArchetypeDoubleScull.IParams = {},
  seed?: number,
): AutoMovieArchetype.IConstruction<
  AutoMovieArchetypeDoubleScull.Affordance,
  AutoMovieArchetypeDoubleScull.Dimension
> {
  const errors: IAutoMovieArchetypeError[] = [];
  const draw: AutoMovieArchetypeDrawSession<AutoMovieArchetypeDoubleScull.Dimension> =
    new AutoMovieArchetypeDrawSession(
      "doubleScull",
      DOUBLE_SCULL_UNITS,
      seed,
      params,
      errors,
    );
  const dimensions: Record<AutoMovieArchetypeDoubleScull.Dimension, number> =
    draw.dimensions(DOUBLE_SCULL_BANDS);
  if (errors.length > 0) return refusedArchetypeConstruction(errors);
  const builder: DoubleScullBuilder = new AutoMovieArchetypeBuilder({
    id: params.id,
    name: "double scull",
    material: "composite",
    acoustic: "plastic",
    draw,
  });
  shellDoubleScull(builder, dimensions.length, dimensions.beam);
  stationDoubleScull(builder, "bow", 0.83, dimensions.oarLength);
  stationDoubleScull(builder, "stroke", -0.96, dimensions.oarLength);
  return { success: true, value: builder.build(dimensions.mass) };
}
