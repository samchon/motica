import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { STILL_RINGS_BANDS } from "../internal/suspended-apparatus/STILL_RINGS_BANDS";
import { STILL_RINGS_UNITS } from "../internal/suspended-apparatus/STILL_RINGS_UNITS";
import { createStillRingsArchetype } from "../internal/suspended-apparatus/createStillRingsArchetype";

/** Constructs the still rings archetype from its recipe. */
export namespace AutoMovieArchetypeStillRings {
  /**
   * A competition still-rings frame. Each ring has its own grip and fore-aft
   * travel around its cable attachment. The model stands on the floor and the
   * two rings sit side by side along X.
   *
   * @param params Fixed dimensions within the admitted bands and its model id.
   * @param seed Draws unspecified dimensions within their bands; absent selects
   *   their midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeStillRings.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStillRings.Affordance,
    AutoMovieArchetypeStillRings.Dimension
  > {
    return createStillRingsArchetype(params, seed);
  }

  /**
   * The affordance ids:
   *
   * - `leftPivot`, `rightPivot`: each ring's cable attachment under the beam, on
   *   `+X` and `-X` half the `spacing` from the middle, the lower inner edge's
   *   height plus the `suspension` above the floor. Each is a hinge whose `+Y`
   *   axis runs along `X`, so the cable, strap and ring swing fore and aft, up
   *   to 80 degrees either way.
   * - `leftGrip`, `rightGrip`: the bottom of each ring, the tube's axis at the
   *   ring's lowest point, where a hand closes round the tube's diameter
   *   (`diameter`); any turn about it is the same grasp. Each frame is
   *   unrotated at rest, with `+X` along the ring's bottom, and rides its
   *   side's pivot, so it moves as the ring swings. The grip is one of the
   *   ring's 12 straight sections long.
   */
  export type Affordance =
    | "leftGrip"
    | "rightGrip"
    | "leftPivot"
    | "rightPivot";

  /**
   * Ring bore, wall thickness, lower inner edge above the floor, attachment
   * span and spacing, strap dimensions, and model mass.
   */
  export type Dimension =
    | "opening"
    | "diameter"
    | "innerHeight"
    | "suspension"
    | "spacing"
    | "strapLength"
    | "strapWidth"
    | "mass";

  /** Fixed dimension overrides and the scene model id. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Model id, defaulting to the producer id. */
    id?: string;
  }

  /** Metres for geometry and kilograms for model mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = STILL_RINGS_UNITS;

  /** Official dimensional bands and a provisional mass for the coarse frame. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    STILL_RINGS_BANDS;
}
