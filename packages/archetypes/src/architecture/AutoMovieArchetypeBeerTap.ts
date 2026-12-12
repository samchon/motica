import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { BEER_TAP_BANDS } from "../internal/plumbing-fixtures/BEER_TAP_BANDS";
import { BEER_TAP_UNITS } from "../internal/plumbing-fixtures/BEER_TAP_UNITS";
import { createBeerTap } from "../internal/plumbing-fixtures/createBeerTap";

/** Public operations for Auto Movie Archetype Beer Tap. */
export namespace AutoMovieArchetypeBeerTap {
  /**
   * A two-faucet beer tower on a bar counter: a column on a round base under a
   * tee head, a standard faucet out of each side of the head's front.
   *
   * The counter is the `XZ` plane, the tower's base centred on the origin, the
   * faucets facing the bartender at `+Z`, spaced along `X`. Each faucet's shank
   * leaves the head's front face at the head's middle height; its spout hangs
   * the maker's drop under the shank and its lever stud rises over the spout.
   * `leftSpout` and `rightSpout` are the spouts' tips, sockets facing down,
   * under which a glass is held; `leftTap` and `rightTap` are the lever studs'
   * tops, where a tap handle screws on and a hand pulls it. The tap handle
   * itself is not built, and the levers state no travel: no source read gives a
   * handle's length or throw.
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeBeerTap.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeBeerTap.Affordance,
    AutoMovieArchetypeBeerTap.Dimension
  > {
    return createBeerTap(params, seed);
  }

  /**
   * The affordance ids:
   *
   * - `leftSpout`, `rightSpout`: the spouts' tips at `+X` and `-X`, facing down.
   * - `leftTap`, `rightTap`: the lever studs' tops, where a handle is pulled.
   */
  export type Affordance = "leftSpout" | "rightSpout" | "leftTap" | "rightTap";

  /** The free dimension: `mass`, kilograms. */
  export type Dimension = "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = BEER_TAP_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `beerTap` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    BEER_TAP_BANDS;
}
