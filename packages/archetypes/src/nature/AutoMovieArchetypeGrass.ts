import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { GRASS_BANDS } from "../internal/plant-geometry/GRASS_BANDS";
import { GRASS_UNITS } from "../internal/plant-geometry/GRASS_UNITS";
import { createGrass } from "../internal/plant-geometry/createGrass";

/** Constructs a bunchgrass clump whose culms bend in the wind. */
export namespace AutoMovieArchetypeGrass {
  /**
   * A little bluestem (Schizachyrium scoparium) clump on the ground at the
   * origin, `+Y` up: leaf blades of the drawn length and width rising from
   * the crown, and five flowering culms fanning to the drawn height and
   * width, each topped by its raceme.
   *
   * Each culm bends in the wind on its own hinge at the ground, `culm0` to
   * `culm4`, siblings on the root: the hinge's `+X` runs up the culm and its
   * `+Y`, about which it turns, lies level across it, square to `Z`, so
   * positive travel leans the culm toward `+Z` and it bends up to 90 degrees
   * either way. Yaw the clump so that the shot's mean wind runs along its
   * `Z`. The blades ride the root.
   *
   * @param params The model id and any fixed dimensions.
   * @param seed A number that draws the dimensions. With no seed, they take
   *   the middle of their bands.
   * @returns The articulated grass clump or independent dimensional findings.
   */
  export function create(
    params: AutoMovieArchetypeGrass.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeGrass.Affordance,
    AutoMovieArchetypeGrass.Dimension
  > {
    return createGrass(params ?? {}, seed);
  }

  /** Each flowering culm's hinge at the ground, carrying the culm and raceme. */
  export type Affordance = `culm${number}`;

  /**
   * Metres: the ground to the culms' tips, the clump's width across them, a
   * leaf blade's length and width; the mass, kilograms.
   */
  export type Dimension = "height" | "width" | "blade" | "bladeWidth" | "mass";

  /** The model id and any fixed dimensions. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The scene model id, which defaults to grass. */
    id?: string;
  }

  /** Units of the dimensions. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = GRASS_UNITS;

  /** Little bluestem's bands, with their sources. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    GRASS_BANDS;
}
