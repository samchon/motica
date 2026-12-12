import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { BALANCE_BEAM_BANDS } from "../internal/balance-apparatus/BALANCE_BEAM_BANDS";
import { BALANCE_BEAM_UNITS } from "../internal/balance-apparatus/BALANCE_BEAM_UNITS";
import { createBalanceBeamArchetype } from "../internal/balance-apparatus/createBalanceBeamArchetype";

/** Constructs the balance beam archetype from its recipe. */
export namespace AutoMovieArchetypeBalanceBeam {
  /**
   * A competition balance beam with a narrow flat bearing surface, shaped sides
   * and two floor stands. The beam runs along Z with its base at floor level
   * and its top socket at the centre of the bearing surface.
   *
   * @param params Fixed dimensions within the admitted model bands and its id.
   * @param seed Draws any unspecified size inside its band; absent selects the
   *   midpoint.
   * @returns The admitted model or independent authored input findings.corners.
   */
  export function create(
    params: AutoMovieArchetypeBalanceBeam.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBalanceBeam.Affordance,
    AutoMovieArchetypeBalanceBeam.Dimension
  > {
    return createBalanceBeamArchetype(params, seed);
  }

  /* Companion dimensions and support for the competition balance beam. */
  /**
   * The affordance id `surface`: the beam's flat top, where a gymnast's feet
   * and hands land, an unrotated frame at its middle `height` above the floor
   * with `+Y` up. It is the top's `width` across along `X` and the beam's
   * `length` along `Z`.
   */
  export type Affordance = "surface";

  /**
   * Length along Z, top height, top width, section width and depth, and total
   * mass.
   */
  export type Dimension =
    | "length"
    | "height"
    | "width"
    | "sectionWidth"
    | "sectionDepth"
    | "mass";

  /** Fixed dimension overrides and the scene model id. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Model id, defaulting to the producer id. */
    id?: string;
  }

  /** Metres for geometry and kilograms for model mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = BALANCE_BEAM_UNITS;

  /** Competition tolerances and a provisional mass for the coarse model. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    BALANCE_BEAM_BANDS;
}
