import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { RAMP_BANDS } from "../internal/building-access/RAMP_BANDS";
import { RAMP_LANDING } from "../internal/building-access/RAMP_LANDING";
import { RAMP_UNITS } from "../internal/building-access/RAMP_UNITS";
import { createRampArchetype } from "../internal/building-access/createRampArchetype";

/** Creates a straight incline with a level top landing. */
export namespace AutoMovieArchetypeRamp {
  /**
   * Creates a straight ramp that rises along `+Z` from nominal floor level.
   *
   * The `slope` contact spans the full staging plane to `top`, with its normal
   * inclined. The slab begins above the nominal toe to keep its thickness above
   * the floor. `landing` covers the level platform beyond `top`.
   *
   * @param params Scene ID and any fixed rise, slope, width or total mass.
   * @param seed Draws omitted dimensions. Without a seed they take their band
   *   midpoints, giving a rise of 0.455 m and a slope of 1:15.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeRamp.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeRamp.Affordance,
    AutoMovieArchetypeRamp.Dimension
  > {
    return createRampArchetype(params, seed);
  }

  /** Fixed depth of the top landing along `+Z`, 1.525 m. */
  export const LANDING: number = RAMP_LANDING;

  /**
   * Names three contacts for staging travel up the ramp.
   *
   * `slope` is the full nominal inclined surface, `top` its uphill edge facing
   * `-Z`, and `landing` the level surface beyond that edge.
   */
  export type Affordance = "slope" | "top" | "landing";

  /**
   * Measurements of the flight and the full ramp body.
   *
   * `slope` is rise divided by horizontal run. `rise` is the landing height in
   * metres, `width` the width across the run in metres, and `mass` the whole
   * model's kilograms.
   */
  export type Dimension = "slope" | "rise" | "width" | "mass";

  /**
   * A ratio for `slope`, metres for `rise` and `width`, and kilograms for
   * `mass`.
   */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = RAMP_UNITS;

  /**
   * Sets optional fixed ramp dimensions and the scene ID.
   *
   * Supply finite values in `BANDS`. Omitted values use the seed draw or band
   * midpoint. Landing depth comes from `LANDING`.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene-unique model ID. Defaults to `ramp`. */
    id?: string;
  }

  /**
   * Accepts slope 1:20?1:12, rise 0.15?0.76 m, width 0.915?1.2 m and mass
   * 200?600 kg, including both ends.
   */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    RAMP_BANDS;
}
