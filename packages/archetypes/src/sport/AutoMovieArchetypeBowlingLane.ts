import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { BOWLING_LANE_PINS } from "../internal/sport-implements/BOWLING_LANE_PINS";
import { createBowlingLaneArchetype } from "../internal/sport-implements/createBowlingLaneArchetype";

/** Constructs the ten-pin bowling lane from its recipe. */
export namespace AutoMovieArchetypeBowlingLane {
  /**
   * A ten-pin lane with the foul line at Z=0, the approach along −Z and the
   * first pin 60 ft along +Z.
   *
   * @param params Optional lane id.
   * @param seed Seed for permitted lane width.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeBowlingLane.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<AutoMovieArchetypeBowlingLane.Affordance, "width"> {
    return createBowlingLaneArchetype(params, seed);
  }

  /*
   * Authorable settings and local support and aim targets of the ten-pin lane. Pin sockets are numbered
   * from the headpin to the last row, which gives each separately placed pin its
   * own origin.
   */
  /**
   * Pin spots numbered in order by row from left to right as seen by the
   * bowler.
   */
  export const PINS: readonly Pin[] = BOWLING_LANE_PINS;

  /**
   * One pin spot's id, `pin1` the headpin 60 ft past the foul line through
   * `pin10`, the last row's right end as the bowler sees it.
   */
  export type Pin =
    | "pin1"
    | "pin2"
    | "pin3"
    | "pin4"
    | "pin5"
    | "pin6"
    | "pin7"
    | "pin8"
    | "pin9"
    | "pin10";

  /**
   * The affordance ids, each frame unrotated with `+Y` up unless stated:
   *
   * - `approach`: the 15 ft approach floor behind the foul line, centred at its
   *   middle on `-Z`; it spans the lane and both gutters along `X`.
   * - `lane`: the lane's top at floor level, centred at its middle on `+Z`; it
   *   spans the lane's `width` along `X` and its length from the foul line to
   *   the pit along `Z`.
   * - `leftGutter`, `rightGutter`: the gutters' floors on `+X` and `-X`, the
   *   bowler's left and right, 0.11 m below the lane and 9.25 in wide, running
   *   the lane's length.
   * - `foulLine`: the foul line's middle at the model's origin, a socket whose
   *   `+Y` points down the lane along `+Z` and whose `+X` runs along the line;
   *   a bowler's slide stops behind it.
   * - `pin1` to `pin10`: the ten pin spots on the lane's top in the standard
   *   triangle 12 in apart, a socket each a pin stands on, numbered by row from
   *   the headpin and, in each row, from the bowler's left to right.
   */
  export type Affordance =
    | "approach"
    | "lane"
    | "leftGutter"
    | "rightGutter"
    | "foulLine"
    | Pin;

  /** Parameters accepted by this producer. */
  export interface IParams {
    /** Optional lane id; `bowlingLane` when absent. */
    id?: string;
  }
}
