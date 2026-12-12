import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { LONG_CANE_BANDS } from "../internal/handheld-accessories/LONG_CANE_BANDS";
import { LONG_CANE_GRIP } from "../internal/handheld-accessories/LONG_CANE_GRIP";
import { LONG_CANE_UNITS } from "../internal/handheld-accessories/LONG_CANE_UNITS";
import { createLongCaneArchetype } from "../internal/handheld-accessories/createLongCaneArchetype";

/** Constructs the long cane archetype from its recipe. */
export namespace AutoMovieArchetypeLongCane {
  /**
   * A long white cane: a straight rigid shaft swept ahead of a blind
   * traveller's feet, held at its grip at the top and touching the floor at its
   * tip.
   *
   * It lies along `+Y` from its tip at the origin to its top. `tip` is the
   * floor contact facing down; `grip` is the handle below the top, its `+X`
   * along the shaft, where the hand holds it as a pencil-like extension of the
   * index finger.
   *
   * @param params Any dimension the author fixes inside its band, and an
   *   optional scene id.
   * @param seed The seed that draws every dimension left free inside its band;
   *   absent, the middle of each band.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeLongCane.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeLongCane.Affordance,
    AutoMovieArchetypeLongCane.Dimension
  > {
    return createLongCaneArchetype(params, seed);
  }

  /**
   * The affordance ids. The cane lies along `+Y` from its tip at the origin:
   *
   * - `grip`: the handle at the top, `GRIP` long and centred half that below the
   *   top, where one hand holds the cane in a power grip as an extension of the
   *   index finger. Its frame sits on the axis with `+X` along the shaft and
   *   `+Y` along `+Z`; any turn about it is the same grasp.
   * - `tip`: the tip at the origin that touches the floor, a surface whose `+Y`
   *   points down.
   */
  export type Affordance = "grip" | "tip";

  /** The dimensions the author may fix inside their bands. */
  export type Dimension = "length" | "diameter" | "mass";

  /** The grip's length along the shaft, metres (provisional: a hand's breadth). */
  export const GRIP: number = LONG_CANE_GRIP;

  /** Each dimension's unit. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = LONG_CANE_UNITS;

  /** The dimensions fixed by the author, and an optional scene id. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** A unique scene identifier, defaulting to the family name. */
    id?: string;
  }

  /** The sourced bands. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    LONG_CANE_BANDS;
}
