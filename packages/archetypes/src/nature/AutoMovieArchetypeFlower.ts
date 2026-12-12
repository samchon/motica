import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { FLOWER_BANDS } from "../internal/plant-geometry/FLOWER_BANDS";
import { FLOWER_UNITS } from "../internal/plant-geometry/FLOWER_UNITS";
import { createFlower } from "../internal/plant-geometry/createFlower";

/** Constructs a daisy whose stem bends in the wind. */
export namespace AutoMovieArchetypeFlower {
  /**
   * An oxeye daisy (Leucanthemum vulgare) standing on the ground at the
   * origin, `+Y` up: a single stem to a bloom of white rays round a yellow
   * disc, its top edge at the drawn height and its face tilted 45 degrees
   * toward `+Z`, over three basal leaves.
   *
   * The `stem` hinge at the ground bends the stem and its bloom in the wind:
   * the hinge's `+X` runs up the stem and its `+Y`, about which it turns,
   * lies level across it, square to `Z`, so positive travel leans the stem
   * toward `+Z` and it bends up to 90 degrees either way. The basal leaves
   * ride the root. Yaw the plant so that the shot's mean wind runs along its
   * `Z`.
   *
   * @param params The model id and any fixed dimensions.
   * @param seed A number that draws the dimensions. With no seed, they take
   *   the middle of their bands.
   * @returns The articulated daisy or independent dimensional findings.
   */
  export function create(
    params: AutoMovieArchetypeFlower.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeFlower.Affordance,
    AutoMovieArchetypeFlower.Dimension
  > {
    return createFlower(params ?? {}, seed);
  }

  /** The stem's hinge at the ground, carrying the stem and the bloom. */
  export type Affordance = "stem";

  /**
   * Metres: the ground to the bloom's top, the bloom's diameter and a basal
   * leaf's length; the mass, kilograms.
   */
  export type Dimension = "height" | "bloom" | "leaf" | "mass";

  /** The model id and any fixed dimensions. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The scene model id, which defaults to flower. */
    id?: string;
  }

  /** Units of the dimensions. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = FLOWER_UNITS;

  /** The oxeye daisy's bands, with their sources. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    FLOWER_BANDS;
}
