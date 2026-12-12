import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { SKATEBOARD_BANDS } from "../internal/sport-implements/SKATEBOARD_BANDS";
import { SKATEBOARD_MODELS } from "../internal/sport-implements/SKATEBOARD_MODELS";
import { SKATEBOARD_UNITS } from "../internal/sport-implements/SKATEBOARD_UNITS";
import { createSkateboardArchetype } from "../internal/sport-implements/createSkateboardArchetype";

/** Constructs the skateboard archetype from its recipe. */
export namespace AutoMovieArchetypeSkateboard {
  /**
   * A skateboard standing on its wheels, its nose toward `-Z`.
   *
   * Its deck is one of the maker's two decks read, whole: the model given, or
   * one drawn from the seed, as thick as seven of the supplier's maple veneers,
   * the ply count the maker states. Each truck holds its axle the truck's read
   * height under the deck at the deck's wheelbase, and each axle carries two
   * wheels of the read diameter. `deck` is the deck's top and the stance
   * anchors sit above the axles. Each wheel has its lowest local line marked.
   * `tailStrike` marks the rear underside for comparing the board's pose to the
   * ground.
   *
   * @param params The deck and any dimension the author fixes.
   * @param seed The seed that draws the deck when it is not given and every
   *   dimension left free inside its band; absent, the first deck and the
   *   middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeSkateboard.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSkateboard.Affordance,
    AutoMovieArchetypeSkateboard.Dimension
  > {
    return createSkateboardArchetype(params, seed);
  }

  /**
   * The decks read, each named by its width by length in inches:
   *
   * - `7.75x31.75`: Powell Peralta's Kilian Martin Wolf 4, 7.75 by 31.75 in, with
   *   a 14 in wheelbase; the default.
   * - `8.5x33.5`: Powell Peralta's Chin Mask, 8.5 by 33.5 in, with a 15 in
   *   wheelbase.
   */
  export type Model = "7.75x31.75" | "8.5x33.5";

  /**
   * Each deck's width, length and wheelbase, metres, the default first: Powell
   * Peralta's 7.75 x 31.75 in with a 14 in wheelbase and 8.5 x 33.5 in with a
   * 15 in wheelbase (the pages `POWELL` gives).
   */
  export const MODELS: Readonly<
    Record<Model, Readonly<Partial<Record<Dimension, number>>>>
  > = SKATEBOARD_MODELS;

  /**
   * The affordance ids:
   *
   * - `deck`: the deck's top at its centre, an unrotated surface frame with `+Y`
   *   up, the deck's `width` along `X` and `length` along `Z`.
   * - `nose`, `tail`: the deck top's ends on `-Z` and `+Z`, ledges the deck's
   *   width long with `+Y` up, `+X` along the end and `+Z` out from the deck.
   * - `frontStance`, `rearStance`: the deck's top over the front (`-Z`) and back
   *   (`+Z`) axles, where a rider's feet stand while riding; each is the deck's
   *   width along `X` and 8 cm, a truck's baseplate, along `Z`.
   * - `tailStrike`: the deck's underside at its rear edge, a ledge along `X` with
   *   `+Y` up, used to compare the board's pitch with the ground when the tail
   *   is struck down.
   * - `tailStance`: the deck's top one wheel radius in from the rear edge, the
   *   rear foot's ball target for the pop; it is the deck's width along `X` and
   *   one wheel diameter along `Z`.
   * - `wheel-front-left`, `wheel-front-right`, `wheel-back-left`,
   *   `wheel-back-right`: each wheel's lowest line at rest, on the ground under
   *   its axle at the front (`-Z`) or back (`+Z`) and on `+X` (left) or `-X`
   *   (right). Each is a ledge with `+Y` up, 32 mm long along `X`, the wheel's
   *   width.
   */
  export type Affordance =
    | "deck"
    | "nose"
    | "tail"
    | "frontStance"
    | "rearStance"
    | "tailStrike"
    | "tailStance"
    | `wheel-${"front" | "back"}-${"left" | "right"}`;

  /**
   * The dimensions:
   *
   * - `width`, `length`, `wheelbase`: the deck's, metres, its model's.
   * - `thickness`: the deck, metres.
   * - `truck`: a truck's height from the deck's underside to the axle, metres.
   * - `wheel`: a wheel's diameter, metres.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "width"
    | "length"
    | "wheelbase"
    | "thickness"
    | "truck"
    | "wheel"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SKATEBOARD_UNITS;

  /** The free dimensions, each drawn from its band. */
  export type Free = Exclude<Dimension, "width" | "length" | "wheelbase">;

  /**
   * The parameters: the deck, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Free, number>> {
    /** Which deck; drawn from the seed when absent. */
    model?: Model;

    /** The model's id, unique in a scene; `skateboard` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Free, IAutoMovieArchetypeBand>> =
    SKATEBOARD_BANDS;
}
