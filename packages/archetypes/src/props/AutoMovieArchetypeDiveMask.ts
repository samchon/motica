import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { DIVE_MASK_BANDS } from "../internal/wearable-geometry/DIVE_MASK_BANDS";
import { DIVE_MASK_UNITS } from "../internal/wearable-geometry/DIVE_MASK_UNITS";
import { createDiveMaskArchetype } from "../internal/wearable-geometry/createDiveMaskArchetype";

/** Constructs the dive mask archetype from its recipe. */
export namespace AutoMovieArchetypeDiveMask {
  /**
   * A diving mask over the eyes and nose. Its origin is the lens' centre, `+Z`
   * out of the face and `+Y` up. `wear` is the skirt's inside, `+Y` toward the
   * face, which seats on the face over the eyes and nose; `nose` is the nose
   * pocket a hand pinches to equalize.
   *
   * @param params Scene identity and dimensions within their bands.
   * @param seed Draws free dimensions within their bands.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeDiveMask.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeDiveMask.Affordance,
    AutoMovieArchetypeDiveMask.Dimension
  > {
    return createDiveMaskArchetype(params, seed);
  }

  /* The dive mask's dimensions and socket. */
  /**
   * The affordance ids. The mask's origin is the lens's centre, `+Z` out of the
   * face and `+Y` up:
   *
   * - `wear`: the skirt's inside, 2 cm behind the lens, a socket whose `+Y`
   *   points back toward the face along `-Z` and whose `+X` runs along `X`. It
   *   seats on the wearer's face over the eyes and nose.
   * - `nose`: the nose pocket at the lens's bottom edge, 1 cm forward, an
   *   unrotated socket a hand pinches to equalize.
   */
  export type Affordance = "wear" | "nose";

  /** The lens' width and height, and the mask's mass. */
  export type Dimension = "width" | "height" | "mass";

  /** Scene identity and fixed dimensions. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene subject id. */
    id?: string;
  }

  /** Units of each dimension. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = DIVE_MASK_UNITS;

  /** Staged bands. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    DIVE_MASK_BANDS;
}
