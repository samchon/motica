import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeBand } from "../core/AutoMovieArchetypeBand";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { HURDLE_RULE_SOURCE } from "../internal/track-apparatus/HURDLE_RULE_SOURCE";
import { createHurdleArchetype } from "../internal/track-apparatus/createHurdleArchetype";
import { hurdleHeightBand as autoMovieArchetypeHurdleDataHeight } from "../internal/track-apparatus/hurdleHeightBand";

/** Constructs the hurdle archetype from its recipe. */
export namespace AutoMovieArchetypeHurdle {
  /**
   * The races, each fixing the top bar's height:
   *
   * - `men110`: the men's 110 m sprint hurdles, 1.067 m.
   * - `women100`: the women's 100 m sprint hurdles, 0.838 m.
   * - `men400`: the men's 400 m hurdles, 0.914 m.
   * - `women400`: the women's 400 m hurdles, 0.762 m.
   */
  export type Kind = "men110" | "women100" | "men400" | "women400";

  /**
   * The affordance ids:
   *
   * - `top`: the top bar's upper front edge along `+X`, `+Y` up, `+Z` toward the
   *   runner.
   * - `bar`: the top bar, taken from the runner's side.
   */
  export type Affordance = "top" | "bar";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the top bar's top above the track.
   * - `width`: across the lane, the uprights' outsides.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "width" | "mass";

  /**
   * The parameters: the race, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which race. */
    kind: Kind;

    /** The model's id, unique in a scene; `hurdle` when absent. */
    id?: string;
  }

  /**
   * A track hurdle of a sprint or a 400 m hurdles race.
   *
   * It stands across the lane, its top bar along `X` centred over the origin
   * with its face toward `-Z`, the way the runner comes, and its two feet
   * running back along `+Z` from the uprights. `top` is the top bar's upper
   * edge, the edge a hurdler's lead leg clears, along `+X` with `+Y` up and
   * `+Z` out of its face toward the runner; `bar` the top bar itself, a rod a
   * hand may take.
   *
   * @param params The race and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeHurdle.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeHurdle.Affordance,
    AutoMovieArchetypeHurdle.Dimension
  > {
    return createHurdleArchetype(params, seed);
  }

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = [
    "men110",
    "women100",
    "men400",
    "women400",
  ];

  /** The top bar's height, metres: the rule's 70 mm. */
  export const BAR: number = 0.07;

  /**
   * The top bar's depth front to back, metres: inside the rule's 10 to 25 mm,
   * an estimate.
   */
  export const BAR_DEPTH: number = 0.02;

  /**
   * The feet's length back from the uprights, metres: under the rule's 0.70 m,
   * an estimate.
   */
  export const FOOT: number = 0.6;

  /** The uprights' and feet's thickness, metres: an estimate. */
  export const POST: number = 0.03;

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = {
    height: "m",
    width: "m",
    mass: "kg",
  };

  /** The height band of each race. */
  export const HEIGHTS: Readonly<Record<Kind, IAutoMovieArchetypeBand>> = {
    men110: autoMovieArchetypeHurdleDataHeight(1.067, "men's 110 m"),
    women100: autoMovieArchetypeHurdleDataHeight(0.838, "women's 100 m"),
    men400: autoMovieArchetypeHurdleDataHeight(0.914, "men's 400 m"),
    women400: autoMovieArchetypeHurdleDataHeight(0.762, "women's 400 m"),
  };

  /** The bands every race shares. */
  export const SHARED: Readonly<
    Record<"width" | "mass", IAutoMovieArchetypeBand>
  > = {
    width: AutoMovieArchetypeBand.metres(
      1.18,
      1.2,
      `${HURDLE_RULE_SOURCE}: 1.18 to 1.20 m wide`,
    ),
    mass: AutoMovieArchetypeBand.of(
      "kg",
      10,
      12,
      `${HURDLE_RULE_SOURCE}: not less than 10 kg; the rule sets no upper end, and no maker's weight was read`,
      true,
    ),
  };

  /**
   * Each race's bands, its height with the shared width and mass, the table
   * every producer draws from and the gallery lists.
   */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = {
    men110: { ...SHARED, height: HEIGHTS.men110 },
    women100: { ...SHARED, height: HEIGHTS.women100 },
    men400: { ...SHARED, height: HEIGHTS.men400 },
    women400: { ...SHARED, height: HEIGHTS.women400 },
  };
}
