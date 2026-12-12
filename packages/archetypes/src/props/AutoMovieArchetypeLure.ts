import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { LURE_BANDS } from "../internal/handheld-accessories/LURE_BANDS";
import { LURE_UNITS } from "../internal/handheld-accessories/LURE_UNITS";
import { createLureArchetype } from "../internal/handheld-accessories/createLureArchetype";

/** Constructs the lure archetype from its recipe. */
export namespace AutoMovieArchetypeLure {
  /**
   * A small fishing lure: a body the line ties to at its `eye`, cast from a
   * rod's tip and drawn back through the water.
   *
   * It lies at the origin along `+Z`, the eye at its front end.
   *
   * @param params Any dimension the author fixes inside its band, and an
   *   optional scene id.
   * @param seed The seed that draws every dimension left free inside its band;
   *   absent, the middle of each band.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeLure.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeLure.Affordance,
    AutoMovieArchetypeLure.Dimension
  > {
    return createLureArchetype(params, seed);
  }

  /**
   * The affordance id `eye`: the ring at the body's front end, half the lure's
   * `length` along `+Z` from its centre, a socket the line ties to. Its `+Y`
   * points out along `+Z` and its `+X` along `X`.
   */
  export type Affordance = "eye";

  /** The dimensions the author may fix inside their bands. */
  export type Dimension = "length" | "mass";

  /** Each dimension's unit. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = LURE_UNITS;

  /** The dimensions fixed by the author, and an optional scene id. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** A unique scene identifier, defaulting to the family name. */
    id?: string;
  }

  /** The sourced bands. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    LURE_BANDS;
}
