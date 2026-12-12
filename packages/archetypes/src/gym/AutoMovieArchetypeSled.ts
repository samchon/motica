import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { SLED_BANDS } from "../internal/training-apparatus/SLED_BANDS";
import { SLED_BASE } from "../internal/training-apparatus/SLED_BASE";
import { SLED_HAND } from "../internal/training-apparatus/SLED_HAND";
import { SLED_MODELS } from "../internal/training-apparatus/SLED_MODELS";
import { SLED_POLE } from "../internal/training-apparatus/SLED_POLE";
import { SLED_UNITS } from "../internal/training-apparatus/SLED_UNITS";
import { createSledArchetype } from "../internal/training-apparatus/createSledArchetype";

/** Constructs the sled archetype from its recipe. */
export namespace AutoMovieArchetypeSled {
  /**
   * A push sled: a weighted base on the floor with two upright poles a pusher
   * leans into.
   *
   * The base runs forward along `+Z` from its back edge at the origin, centred
   * on `X`, and the pusher stands behind it at `-Z`, facing `+Z`. The two poles
   * rise from the base's back corners; `left` and `right` are the upper reach
   * of each, the pusher's left and right hand's handle (`left` at `+X`, the
   * pusher's left as it faces `+Z`), taken from behind (`-Z`) with the pole's
   * axis along `+X` of the frame; `deck` is the base's top, where plates are
   * loaded.
   *
   * @param params The sled model and any dimension the author fixes.
   * @param seed The seed that draws the model when it is not given and every
   *   dimension left free inside its band; absent, the first model and the
   *   middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeSled.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSled.Affordance,
    AutoMovieArchetypeSled.Dimension
  > {
    return createSledArchetype(params, seed);
  }

  /** The base's thickness, metres: an estimate. */
  export const BASE: number = SLED_BASE;

  /** The poles' diameter, metres: an estimate. */
  export const POLE: number = SLED_POLE;

  /** A hand's breadth on the pole below its top, metres: an estimate. */
  export const HAND: number = SLED_HAND;

  /**
   * The affordance ids:
   *
   * - `left`, `right`: the poles' tops, the pusher's left and right handles,
   *   taken from `-Z`.
   * - `deck`: the base's top.
   */
  export type Affordance = "left" | "right" | "deck";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the poles' tops above the floor.
   * - `spacing`: between the poles' axes.
   * - `length`, `width`: the base's.
   * - `mass`: kilograms, unloaded.
   */
  export type Dimension = "height" | "spacing" | "length" | "width" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SLED_UNITS;

  /**
   * Rogue's push sleds, each picked whole:
   *
   * - `Slice`: Rogue's Slice sled; the default.
   * - `Echo Dog`: Rogue's Echo Dog sled, 36.5 in long, 25 in wide and 37.5 in
   *   tall.
   */
  export type Model = "Slice" | "Echo Dog";

  /**
   * Each sled's figures, metres and kilograms, the default first: Rogue's Slice
   * Sled, "27.5 x 22.75 in", 37.25 in to the handles' tops, 65 lb
   * (https://support.roguefitness.com/hc/en-us/articles/47308098443156-Product-Guide-Rogue-Slice-Sled);
   * its Echo Dog Sled, 36.5 x 25 in, 37.5 in high with its uprights, 87 lb
   * (https://www.roguefitness.com/rogue-echo-dog-sled).
   */
  export const MODELS: Readonly<
    Record<Model, Readonly<Partial<Record<Dimension, number>>>>
  > = SLED_MODELS;

  /** The parameters: the sled, and the spacing fixed to a value inside its band. */
  export interface IParams extends Partial<Record<"spacing", number>> {
    /** Rogue's sled; drawn from the seed when absent. */
    model?: Model;

    /** The model's id, unique in a scene; `sled` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<"spacing", IAutoMovieArchetypeBand>> =
    SLED_BANDS;
}
