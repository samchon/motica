import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { HEAVY_BAG_BANDS } from "../internal/training-apparatus/HEAVY_BAG_BANDS";
import { HEAVY_BAG_UNITS } from "../internal/training-apparatus/HEAVY_BAG_UNITS";
import { createHeavyBagArchetype } from "../internal/training-apparatus/createHeavyBagArchetype";

/** Constructs the heavy bag archetype from its recipe. */
export namespace AutoMovieArchetypeHeavyBag {
  /**
   * A hanging heavy bag: a cylinder of the drawn height and diameter hanging
   * from its hook.
   *
   * It hangs from its `hook` at the origin, the middle of its top, the bag
   * below it along `-Y`; the chain is the placement's, since no listing read
   * gives its length; the side struck faces `+Z`. `target` is the bag's face at
   * its middle height, a surface along `+Z` a punch or a kick lands on, `+X`
   * across the bag and its depth the bag's height; `hook` is the hanging point,
   * `+Y` up. Where the hook hangs, a ceiling's or a stand's, is the
   * placement's.
   *
   * A bag swinging after a hit is a force law's work, not this archetype's.
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeHeavyBag.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeHeavyBag.Affordance,
    AutoMovieArchetypeHeavyBag.Dimension
  > {
    return createHeavyBagArchetype(params, seed);
  }

  /**
   * The affordance ids:
   *
   * - `target`: the struck face at mid-height, `+Y` along `+Z`.
   * - `hook`: the hanging point at the origin.
   */
  export type Affordance = "target" | "hook";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the bag's.
   * - `diameter`: the bag's.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "diameter" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = HEAVY_BAG_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `heavyBag` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    HEAVY_BAG_BANDS;
}
