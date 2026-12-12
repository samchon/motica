import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { AXILLARY_CRUTCH_BANDS } from "../internal/handheld-accessories/AXILLARY_CRUTCH_BANDS";
import { AXILLARY_CRUTCH_GRIP } from "../internal/handheld-accessories/AXILLARY_CRUTCH_GRIP";
import { AXILLARY_CRUTCH_GRIP_LENGTH } from "../internal/handheld-accessories/AXILLARY_CRUTCH_GRIP_LENGTH";
import { AXILLARY_CRUTCH_PAD_DEPTH } from "../internal/handheld-accessories/AXILLARY_CRUTCH_PAD_DEPTH";
import { AXILLARY_CRUTCH_PAD_HEIGHT } from "../internal/handheld-accessories/AXILLARY_CRUTCH_PAD_HEIGHT";
import { AXILLARY_CRUTCH_PAD_WIDTH } from "../internal/handheld-accessories/AXILLARY_CRUTCH_PAD_WIDTH";
import { AXILLARY_CRUTCH_UNITS } from "../internal/handheld-accessories/AXILLARY_CRUTCH_UNITS";
import { createAxillaryCrutchArchetype } from "../internal/handheld-accessories/createAxillaryCrutchArchetype";

/** Constructs the axillary crutch archetype from its recipe. */
export namespace AutoMovieArchetypeAxillaryCrutch {
  /**
   * An axillary (underarm) crutch: a shaft from its rubber tip to its underarm
   * pad, with a handgrip across it where the hand bears the body's weight.
   *
   * It stands on its tip at the origin, the pad up `+Y`, and the pad's length
   * and the handgrip along `+Z`, front to back between the side rails as the
   * crutch stands beside its user. `tip` is the floor contact facing down,
   * `grip` the handgrip the hand closes on, and `pad` the underarm pad's top,
   * which the side of the chest presses against two to three finger widths
   * below the axilla, never the axilla itself (Physiopedia, Crutches,
   * https://www.physio-pedia.com/Crutches). The handgrip stands where that
   * fitting puts the wrist crease: read through Drillis and Contini's segment
   * heights (wrist crease 0.485, axilla about 0.72 of stature), `GRIP` of the
   * crutch's length above its tip (provisional).
   *
   * @param params Any dimension the author fixes inside its band, and an
   *   optional scene id.
   * @param seed The seed that draws every dimension left free inside its band;
   *   absent, the middle of each band.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeAxillaryCrutch.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeAxillaryCrutch.Affordance,
    AutoMovieArchetypeAxillaryCrutch.Dimension
  > {
    return createAxillaryCrutchArchetype(params, seed);
  }

  /**
   * The affordance ids. The crutch stands on its tip at the origin with the pad
   * up `+Y`:
   *
   * - `grip`: the handgrip across the side rails, `GRIP` of the crutch's `length`
   *   above the tip, a handle `GRIP_LENGTH` long that one hand bears the body's
   *   weight on in a power grip. Its frame sits on the handgrip's axis with
   *   `+Y` up and `+X` along `+Z`; any turn about it is the same grasp.
   * - `tip`: the rubber tip at the origin, the floor contact, a surface whose
   *   `+Y` points down.
   * - `pad`: the underarm pad's top at the crutch's `length`, an unrotated
   *   surface frame with `+Y` up, `PAD_DEPTH` along `X` by `PAD_WIDTH` along
   *   `Z`, which the side of the chest presses below the armpit.
   */
  export type Affordance = "grip" | "tip" | "pad";

  /** The dimensions the author may fix inside their bands. */
  export type Dimension = "length" | "diameter" | "mass";

  /**
   * The handgrip's height above the tip as a share of the crutch's length: the
   * wrist crease's height over the pad's under the fitting rule (provisional).
   */
  export const GRIP: number = AXILLARY_CRUTCH_GRIP;

  /**
   * The handgrip's length across the shaft, metres: the 11.5 cm optimal handle
   * length of the Revised NIOSH Lifting Equation, applied.
   */
  export const GRIP_LENGTH: number = AXILLARY_CRUTCH_GRIP_LENGTH;

  /** The underarm pad's width along the handgrip, metres (provisional). */
  export const PAD_WIDTH: number = AXILLARY_CRUTCH_PAD_WIDTH;

  /** The underarm pad's thickness, metres (provisional). */
  export const PAD_HEIGHT: number = AXILLARY_CRUTCH_PAD_HEIGHT;

  /** The underarm pad's depth across the handgrip, metres (provisional). */
  export const PAD_DEPTH: number = AXILLARY_CRUTCH_PAD_DEPTH;

  /** Each dimension's unit. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = AXILLARY_CRUTCH_UNITS;

  /** The dimensions fixed by the author, and an optional scene id. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** A unique scene identifier, defaulting to the family name. */
    id?: string;
  }

  /** The sourced bands. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    AXILLARY_CRUTCH_BANDS;
}
