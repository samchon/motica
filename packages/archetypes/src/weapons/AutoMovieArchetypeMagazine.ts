import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { MAGAZINE_BANDS } from "../internal/stage-prop-geometry/MAGAZINE_BANDS";
import { MAGAZINE_ROUNDS } from "../internal/stage-prop-geometry/MAGAZINE_ROUNDS";
import { MAGAZINE_UNITS } from "../internal/stage-prop-geometry/MAGAZINE_UNITS";
import { createMagazineArchetype } from "../internal/stage-prop-geometry/createMagazineArchetype";

/** Constructs the magazine archetype from its recipe. */
export namespace AutoMovieArchetypeMagazine {
  /**
   * A detachable box magazine: a pistol's or a rifle's.
   *
   * It stands on its base plate at the origin, its feed lips up along `+Y` and
   * its front, where the rounds' noses point, toward `+Z`. `feed` is the top,
   * facing up, the end that leads into the gun's magazine well. `base` is the
   * base plate's underside, facing down: the palm strikes it to seat the
   * magazine, and the magazine is seated when its `base` coincides with the
   * gun's `magazine` socket, the well's mouth facing down out of the grip
   * (`AutoMovieArchetypeHandgun`), so the body stands up inside the well.
   * `grip` is the body a hand closes round, taken from the `-X` side. A rifle's
   * magazine is drawn straight; its curve is not modelled.
   *
   * @param params The kind, whether it is loaded and any dimension the author
   *   fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeMagazine.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeMagazine.Affordance,
    AutoMovieArchetypeMagazine.Dimension
  > {
    return createMagazineArchetype(params, seed);
  }

  /**
   * The kinds:
   *
   * - `pistol`: a pistol's double-stack magazine.
   * - `rifle`: a rifle's 30-round magazine.
   */
  export type Kind = "pistol" | "rifle";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["pistol", "rifle"];

  /**
   * What a full magazine's rounds add, kilograms: the G17 Gen5's 945 less 708 g
   * with its 17 rounds (https://eu.glock.com/en/products/pistols/g17-gen5), and
   * the PMAG 30's 503 less 146 g.
   */
  export const ROUNDS: Readonly<Record<Kind, number>> = MAGAZINE_ROUNDS;

  /**
   * The affordance ids:
   *
   * - `feed`: the top, facing up, which leads into the well.
   * - `grip`: the body, taken from `-X`.
   * - `base`: the base plate's underside, facing down; coincident with the gun's
   *   `magazine` socket when seated.
   */
  export type Affordance = "feed" | "grip" | "base";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: base plate to feed lips, along `Y`.
   * - `width`: across, along `X`.
   * - `depth`: front to back, along `Z`.
   * - `mass`: empty, kilograms.
   */
  export type Dimension = "length" | "width" | "depth" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = MAGAZINE_UNITS;

  /**
   * The parameters: the kind, whether it is loaded, and any free dimension
   * fixed to a value inside its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which magazine. */
    kind: Kind;

    /**
     * Whether it is full, which adds its rounds' published mass; empty when
     * absent.
     */
    loaded?: boolean;

    /** The model's id, unique in a scene; `magazine` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = MAGAZINE_BANDS;
}
