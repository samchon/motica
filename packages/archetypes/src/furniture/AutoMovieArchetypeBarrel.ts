import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { BARREL_BANDS } from "../internal/furniture-geometry/BARREL_BANDS";
import { BARREL_DRUMS } from "../internal/furniture-geometry/BARREL_DRUMS";
import { BARREL_UNITS } from "../internal/furniture-geometry/BARREL_UNITS";
import { createBarrelArchetype } from "../internal/furniture-geometry/createBarrelArchetype";

/** Constructs an upright empty steel drum or beer keg with two rim grips. */
export namespace AutoMovieArchetypeBarrel {
  /**
   * Build an upright empty barrel with its axis along model `+Y`.
   *
   * The steel drum is 22.5 inches across and its chosen drawing supplies height
   * and mass together. The keg uses bands for all three dimensions.
   *
   * @param params Kind, optional drum model, scene ID and applicable fixed
   *   values. The ID defaults to `barrel`.
   * @param seed Numeric seed for omitted values. Without it the drum defaults
   *   to `DWG20459` and the keg uses its band midpoints.
   * @returns The admitted model or independent authored input findings.surface.

   */
  export function create(
    params: AutoMovieArchetypeBarrel.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBarrel.Affordance,
    AutoMovieArchetypeBarrel.Dimension
  > {
    return createBarrelArchetype(params, seed);
  }

  /**
   * The kinds of barrel:
   *
   * - `steelDrum`: a 55 gallon steel drum.
   * - `keg`: a 50 litre keg.
   */
  export type Kind = "steelDrum" | "keg";

  /** Barrel kinds accepted by `create`. */
  export const KINDS: readonly Kind[] = ["steelDrum", "keg"];

  /**
   * `left` and `right` lie on the top rim at `+X` and `-X` with outward grip
   * normals. `top` is the upward stacking surface.
   */
  export type Affordance = "left" | "right" | "top";

  /** Outside diameter and height in metres, and empty mass in kilograms. */
  export type Dimension = "diameter" | "height" | "mass";

  /** Metres for diameter and height, kilograms for empty mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = BARREL_UNITS;

  /** Pipeline Packaging drawing IDs for the tight-head and open-head drums. */
  export type Drum = "DWG20459" | "DWG20443";

  /**
   * Paired heights and masses from DWG20459 and DWG20443. The first entry is
   * the seedless default.
   */
  export const DRUMS: Readonly<
    Partial<
      Record<
        Kind,
        Readonly<Record<Drum, Readonly<Partial<Record<Dimension, number>>>>>
      >
    >
  > = BARREL_DRUMS;

  /**
   * Barrel kind, optional scene ID, steel drum model and applicable finite
   * dimensions.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Selects steel drum or keg construction and dimension admission. */
    kind: Kind;

    /** Optional steel drum model. The keg takes its dimensions from its bands. */
    model?: Drum;

    /** Scene object ID, defaulting to `barrel`. */
    id?: string;
  }

  /**
   * The steel drum's fixed diameter and the keg's diameter, height and mass
   * ranges.
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = BARREL_BANDS;
}
