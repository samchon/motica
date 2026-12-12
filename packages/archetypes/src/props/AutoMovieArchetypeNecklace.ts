import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { NECKLACE_BANDS } from "../internal/handheld-accessories/NECKLACE_BANDS";
import { NECKLACE_CLASP } from "../internal/handheld-accessories/NECKLACE_CLASP";
import { NECKLACE_SIDE } from "../internal/handheld-accessories/NECKLACE_SIDE";
import { NECKLACE_UNITS } from "../internal/handheld-accessories/NECKLACE_UNITS";
import { createNecklaceArchetype } from "../internal/handheld-accessories/createNecklaceArchetype";
import { depthNecklaceArchetype } from "../internal/handheld-accessories/depthNecklaceArchetype";

/**
 * Constructs a closed chain or ribbon loop with an inside aperture and paired
 * grips.
 */
export namespace AutoMovieArchetypeNecklace {
  /**
   * Build a rigid elliptical necklace lying in model XZ with its back at the
   * origin and its pendant toward `+Z`.
   *
   * The drawn length and breadth set the nominal ellipse. Twenty-four straight
   * pieces approximate that centreline. A short, wide chain uses a shallower
   * front-to-back axis to retain both measurements.
   *
   * @param params Chain or ribbon, optional scene ID and measurements admitted
   *   by that kind. Omission selects `chain`.
   * @param seed Numeric seed for omitted measurements. Without it, the chain is
   *   0.7112 metres long and 0.21 metres across.
   * @returns The admitted model or independent authored input findings.aperture and two grips. The default ID is `necklace` for chain and
   *   `neckMedal` for ribbon.
   */
  export function create(
    params: AutoMovieArchetypeNecklace.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeNecklace.Affordance,
    AutoMovieArchetypeNecklace.Dimension
  > {
    return createNecklaceArchetype(params, seed);
  }

  /**
   * The kinds:
   *
   * - `chain`: a chain with a small pendant.
   * - `ribbon`: a ribbon with a medal disc.
   */
  export type Kind = "chain" | "ribbon";

  /** Both admitted closed-loop kinds in gallery order. */
  export const KINDS: readonly Kind[] = ["chain", "ribbon"];

  /**
   * Rear `wear` and pendant `front` sockets, inner `opening`, and opposed
   * `holdLeft` and `holdRight` along the loop.
   */
  export type Affordance =
    | "wear"
    | "front"
    | "opening"
    | "holdLeft"
    | "holdRight";

  /**
   * Nominal loop perimeter, centreline breadth and disc diameter in metres.
   * Mass is in kilograms.
   */
  export type Dimension = "length" | "breadth" | "disc" | "mass";

  /** Chain grip angle from the back centre, 35 degrees expressed in radians. */
  export const CLASP: number = NECKLACE_CLASP;

  /** Ribbon grip angle at the widest points, pi over two radians from the back. */
  export const SIDE: number = NECKLACE_SIDE;

  /** Units for the saved loop perimeter, breadth, disc diameter and mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = NECKLACE_UNITS;

  /**
   * Optional chain or ribbon kind, scene ID and applicable finite band
   * measurements.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Selects the chain or ribbon bands. Omission uses `chain`. */
    kind?: Kind;

    /**
     * Scene object ID, defaulting to `necklace` for chain or `neckMedal` for
     * ribbon.
     */
    id?: string;
  }

  /** Per-kind bands for the nominal perimeter, breadth, disc diameter and mass. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = NECKLACE_BANDS;

  /**
   * Find the front-to-back half-axis for a circular or deeper ellipse.
   *
   * Uses Ramanujan's first perimeter approximation. The public helper keeps the
   * half-axis at least the supplied half-breadth. The factory uses the shallow
   * root directly for its short and wide chain recipes.
   *
   * @param length Nominal loop perimeter in metres.
   * @param b Positive half-breadth in metres.
   * @returns The half-depth in metres, with a minimum of `b`.
   */
  export function depth(length: number, b: number): number {
    return depthNecklaceArchetype(length, b);
  }
}
