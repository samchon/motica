import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { POOL_WATER_BANDS } from "../internal/field-and-court/POOL_WATER_BANDS";
import { POOL_WATER_UNITS } from "../internal/field-and-court/POOL_WATER_UNITS";
import { createPoolWaterArchetype } from "../internal/field-and-court/createPoolWaterArchetype";

/** Public operations for Auto Movie Archetype Pool Water. */
export namespace AutoMovieArchetypePoolWater {
  /**
   * A rectangular pool water surface at local Y = 0, with positive Y up. The
   * translucent material shows limbs below the swimming plane. The `water`
   * affordance gives a placement reader the same plane and extents.
   *
   * @param params Optional fixed surface dimensions, in metres, and model id.
   * @param seed The seed for omitted dimensions. With no seed, use each band's
   *   midpoint.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypePoolWater.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IAdmission<
    AutoMovieArchetype<"water", AutoMovieArchetypePoolWater.Dimension, null>
  > {
    return createPoolWaterArchetype(params, seed);
  }

  /** The separate width and length axes of the rectangle. */
  export type Dimension = "width" | "length";

  /** Positive spans of the water surface and its optional model id. */
  export interface IParams {
    /** Span along local X, in metres. Drawn when absent. */
    width?: number;
    /** Span along local Z, in metres. Drawn when absent. */
    length?: number;
    /** Model id. Defaults to `poolWater`. */
    id?: string;
  }

  /** Both horizontal spans are measured in metres. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = POOL_WATER_UNITS;

  /** Provisional authoring spans from one lane to a full pool surface. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    POOL_WATER_BANDS;
}
