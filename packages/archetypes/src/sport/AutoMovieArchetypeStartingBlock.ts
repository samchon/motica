import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { STARTING_BLOCK_BANDS } from "../internal/track-apparatus/STARTING_BLOCK_BANDS";
import { STARTING_BLOCK_MODELS } from "../internal/track-apparatus/STARTING_BLOCK_MODELS";
import { STARTING_BLOCK_PLATE_THICKNESS } from "../internal/track-apparatus/STARTING_BLOCK_PLATE_THICKNESS";
import { STARTING_BLOCK_UNITS } from "../internal/track-apparatus/STARTING_BLOCK_UNITS";
import { createStartingBlockArchetype } from "../internal/track-apparatus/createStartingBlockArchetype";

/** Constructs the starting block archetype from its recipe. */
export namespace AutoMovieArchetypeStartingBlock {
  /**
   * A sprinter's starting block: a rail along the lane with a front and a rear
   * foot plate.
   *
   * The rail runs back along `-Z` from its front end at the origin, the runner
   * facing `+Z`. The front plate stands `setback` behind the front end and the
   * rear plate `spacing` behind that, each tilted back by `angle` from upright
   * and set a little to its own side of the rail. `front` and `rear` are the
   * plates the soles press, each `+Y` out of its plate toward the sole and `+X`
   * across the foot; which foot goes forward is the runner's.
   *
   * @param params The block's model and any setting the author fixes.
   * @param seed The seed that draws the model when it is not given and every
   *   setting left free inside its band; absent, the first model and the middle
   *   of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeStartingBlock.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStartingBlock.Affordance,
    AutoMovieArchetypeStartingBlock.Dimension
  > {
    return createStartingBlockArchetype(params, seed);
  }

  /** Each plate's thickness, metres: an estimate. */
  export const PLATE_THICKNESS: number = STARTING_BLOCK_PLATE_THICKNESS;

  /**
   * Polanik's competition starting blocks, each picked whole:
   *
   * - `PBS-01`: a 75 mm rail and 115 by 190 mm plates, 7.7 kg; the default.
   * - `PBS15-02-W`: an 80 mm rail and 130 by 245 mm plates, 5.4 kg.
   */
  export type Model = "PBS-01" | "PBS15-02-W";

  /**
   * Each block's figures, metres and kilograms, the default first: the steel
   * PBS-01 "with an 85 x 7.5 cm centre bar and 19 x 11.5 cm footplates, 7.7 kg"
   * (https://www.athleticsdirect.co.uk/product/polanik-competition-steel-starting-blocks);
   * the aluminium PBS15-02-W "with a 90.8 x 8 cm bar and 24.5 x 13 cm plates,
   * 5.4 kg"
   * (https://www.athleticsdirect.co.uk/product/polanik-competition-aluminium-starting-block).
   * A plate's larger figure is its height along the face, its smaller its width
   * across the foot.
   */
  export const MODELS: Readonly<
    Record<Model, Readonly<Partial<Record<Dimension, number>>>>
  > = STARTING_BLOCK_MODELS;

  /**
   * The affordance ids:
   *
   * - `front`: the front plate's face.
   * - `rear`: the rear plate's face.
   */
  export type Affordance = "front" | "rear";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `setback`: the front plate behind the rail's front end.
   * - `spacing`: the rear plate behind the front plate.
   * - `angle`: each plate tilted back from upright, degrees.
   * - `rail`: the bar's width; its height is half of it, an estimate.
   * - `plateWidth`, `plateHeight`: each plate across the foot and along its face.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "setback"
    | "spacing"
    | "angle"
    | "rail"
    | "plateWidth"
    | "plateHeight"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = STARTING_BLOCK_UNITS;

  /** The settings a sprinter adjusts. */
  export type Setting = "setback" | "spacing" | "angle";

  /**
   * The parameters: the block, and any setting fixed to a value inside its
   * band.
   */
  export interface IParams extends Partial<Record<Setting, number>> {
    /** Polanik's block; drawn from the seed when absent. */
    model?: Model;

    /** The model's id, unique in a scene; `startingBlock` when absent. */
    id?: string;
  }

  /** The band of each setting. */
  export const BANDS: Readonly<Record<Setting, IAutoMovieArchetypeBand>> =
    STARTING_BLOCK_BANDS;
}
