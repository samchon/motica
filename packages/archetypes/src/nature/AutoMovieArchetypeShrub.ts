import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { SHRUB_BANDS } from "../internal/plant-geometry/SHRUB_BANDS";
import { SHRUB_UNITS } from "../internal/plant-geometry/SHRUB_UNITS";
import { createShrub } from "../internal/plant-geometry/createShrub";

/** Constructs a rounded shrub whose main stems bend in the wind. */
export namespace AutoMovieArchetypeShrub {
  /**
   * A common boxwood (Buxus sempervirens) on the ground at the origin, `+Y`
   * up: a dense, rounded crown, one ellipsoid from near the ground to the
   * drawn height and as wide as the drawn width. Three stems carry its rigid
   * sectors, and the visible crown blends their motion as a continuous skin.
   *
   * Each main stem bends in the wind on its own hinge at the ground, `stem0`
   * to `stem2`, siblings on the root: the hinge's `+X` runs up the stem and
   * its `+Y`, about which it turns, lies level across it, square to `Z`, so
   * positive travel leans the stem toward `+Z` and it bends up to 90 degrees
   * either way. Yaw the shrub so that the shot's mean wind runs along its
   * `Z`.
   *
   * @param params The model id and any fixed dimensions.
   * @param seed A number that draws the dimensions. With no seed, they take
   *   the middle of their bands.
   * @returns The articulated shrub or independent dimensional findings.
   */
  export function create(
    params: AutoMovieArchetypeShrub.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeShrub.Affordance,
    AutoMovieArchetypeShrub.Dimension
  > {
    return createShrub(params ?? {}, seed);
  }

  /** Each main stem's hinge at the ground, carrying the stem and its crown sector. */
  export type Affordance = `stem${number}`;

  /** Metres: the ground to the crown's top and the crown's width; the mass, kilograms. */
  export type Dimension = "height" | "width" | "mass";

  /** The model id and any fixed dimensions. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The scene model id, which defaults to shrub. */
    id?: string;
  }

  /** Units of the dimensions. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SHRUB_UNITS;

  /** Common boxwood's bands, with their sources. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    SHRUB_BANDS;
}
