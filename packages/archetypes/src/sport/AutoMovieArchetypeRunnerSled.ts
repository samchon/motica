import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import { RUNNER_SLED_BAR } from "../internal/sport-implements/RUNNER_SLED_BAR";
import { RUNNER_SLED_DECK } from "../internal/sport-implements/RUNNER_SLED_DECK";
import { RUNNER_SLED_INSET } from "../internal/sport-implements/RUNNER_SLED_INSET";
import { RUNNER_SLED_KNEE } from "../internal/sport-implements/RUNNER_SLED_KNEE";
import { RUNNER_SLED_MODELS } from "../internal/sport-implements/RUNNER_SLED_MODELS";
import { RUNNER_SLED_NOSE } from "../internal/sport-implements/RUNNER_SLED_NOSE";
import { RUNNER_SLED_RUNNER } from "../internal/sport-implements/RUNNER_SLED_RUNNER";
import { RUNNER_SLED_RUNNER_HEIGHT } from "../internal/sport-implements/RUNNER_SLED_RUNNER_HEIGHT";
import { RUNNER_SLED_SEAT } from "../internal/sport-implements/RUNNER_SLED_SEAT";
import { RUNNER_SLED_UNITS } from "../internal/sport-implements/RUNNER_SLED_UNITS";
import { createRunnerSledArchetype } from "../internal/sport-implements/createRunnerSledArchetype";

/** Constructs the recreational runner sled a seated rider rides downhill. */
export namespace AutoMovieArchetypeRunnerSled {
  /**
   * A steel-runner sled: a birch deck on two runners, with a steering bar ahead
   * of the deck where the runners curl up.
   *
   * The sled runs forward along `+Z`, centred on the origin, its runners on the
   * snow at `y = 0`. A rider sits on `deck` facing `+Z`, hips `SEAT` metres
   * ahead of the deck's rear edge; `leftRail` and `rightRail` are the deck's
   * side edges beside those hips, the rider's left (`+X`) and right hand's
   * hold. Length, width, height and mass are Paricon's; the runner, deck and
   * nose proportions are estimates.
   *
   * @param params The sled model and the scene id.
   * @param seed Draws the model when it is not given; absent, the first model.
   * @returns The sled at rest or a finding for an unavailable catalogue model.
   */
  export function create(
    params: IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<Affordance, Dimension> {
    return createRunnerSledArchetype(params, seed);
  }

  /**
   * How far ahead of the deck's rear edge a seated rider's hips sit, metres: an
   * estimate that leaves the shortest model's deck ahead for the legs.
   */
  export const SEAT: number = RUNNER_SLED_SEAT;

  /** The runners' curled nose beyond the deck's front edge, metres: an estimate. */
  export const NOSE: number = RUNNER_SLED_NOSE;

  /** The deck's thickness, metres: an estimate. */
  export const DECK: number = RUNNER_SLED_DECK;

  /** A runner's width, metres: an estimate. */
  export const RUNNER: number = RUNNER_SLED_RUNNER;

  /** A runner's height above the snow, metres: an estimate. */
  export const RUNNER_HEIGHT: number = RUNNER_SLED_RUNNER_HEIGHT;

  /** Each runner's inset from the deck's side edge, metres: an estimate. */
  export const INSET: number = RUNNER_SLED_INSET;

  /** A knee brace's length along the runner, metres: an estimate. */
  export const KNEE: number = RUNNER_SLED_KNEE;

  /** The steering bar's depth along the sled, metres: an estimate. */
  export const BAR: number = RUNNER_SLED_BAR;

  /**
   * The affordance ids:
   *
   * - `deck`: the deck's top, where the rider sits.
   * - `leftRail`, `rightRail`: the deck's side edges beside the seated hips, the
   *   rider's left (`+X`) and right hand's hold.
   */
  export type Affordance = "deck" | "leftRail" | "rightRail";

  /**
   * The dimensions, all the model's: `length` overall, `width` across the deck,
   * `height` from the snow to the deck's top, metres; `mass`, kilograms.
   */
  export type Dimension = "length" | "width" | "height" | "mass";

  /** Each dimension's unit, which any model's figure for it shares. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = RUNNER_SLED_UNITS;

  /**
   * Paricon's Flexible Flyer steel-runner sleds by their length, each 20.5 in
   * wide and 6.5 in tall:
   *
   * - `flexibleFlyer54`: the 54 in sled, 13 lb; the default.
   * - `flexibleFlyer48`: the 48 in sled, 12 lb.
   * - `flexibleFlyer60`: the 60 in sled, 14 lb.
   */
  export type Model = "flexibleFlyer54" | "flexibleFlyer48" | "flexibleFlyer60";

  /**
   * Each sled's assembled figures, the default first: Paricon's items 1054,
   * 1048 and 1060, 54, 48 and 60 in long, each 20.5 in wide and 6.5 in high,
   * weighing 13, 12 and 14 lb (https://www.pariconsleds.com/classic-sleds).
   */
  export const MODELS: Readonly<
    Record<Model, Readonly<Record<Dimension, number>>>
  > = RUNNER_SLED_MODELS;

  /** The parameters: the sled model and the scene id. */
  export interface IParams {
    /** Paricon's sled; drawn from the seed when absent. */
    model?: Model;

    /** The model's id, unique in a scene; `runnerSled` when absent. */
    id?: string;
  }
}
