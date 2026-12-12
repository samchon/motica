import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeBand } from "../core/AutoMovieArchetypeBand";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { STARTING_GATE_ESTIMATE_SOURCE } from "../internal/field-and-court/STARTING_GATE_ESTIMATE_SOURCE";
import { createStartingGateArchetype } from "../internal/track-apparatus/createStartingGateArchetype";

/** Constructs the starting gate archetype from its recipe. */
export namespace AutoMovieArchetypeStartingGate {
  /**
   * A horse-racing starting gate: a row of stalls between padded partitions
   * under an overhead frame, each with a pair of front doors that open together
   * and a rear door a horse is loaded through.
   *
   * The gate stands on level ground with the middle of its front at the origin,
   * facing `+Z`, the way the field runs; the stalls reach back toward `-Z` by
   * the stall's depth, numbered from `-X` to `+X`. The stall pitch is the
   * 20-stall Derby gate's 65 feet over its stalls. Each stall's two front
   * leaves meet at its middle, each hinged at its partition; `door0` is the
   * first stall's leaf on `-X` and every other front leaf follows it, so one
   * travel opens the whole front together up to 90 degrees, where each leaf
   * lies along its partition and the stall's full clear width is open toward
   * `+Z`. `rear<k>` is the k-th stall's rear door, hinged at its `+X` partition
   * and swinging back toward `-Z` as far, set independently for loading.
   * `stall<k>` is the floor of the k-th stall where a horse stands, facing
   * `+Z`.
   *
   * @param params The number of stalls and any dimension the author fixes.
   * @param seed The seed that draws every free dimension inside its band;
   *   absent, the middle of each band.
   * @returns The admitted model or findings about the authored inputs.
   */
  export function create(
    params: AutoMovieArchetypeStartingGate.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStartingGate.Affordance,
    AutoMovieArchetypeStartingGate.Dimension
  > {
    return createStartingGateArchetype(params, seed);
  }

  /**
   * The affordance ids, each stall `k` from 0 on `-X`:
   *
   * - `door<n>`: the front leaves' hinges, `door<2k>` on the stall's `-X` side
   *   and `door<2k+1>` on its `+X` side; every leaf follows `door0`, so
   *   `door0`'s travel opens the whole front toward `+Z`. Each hinge sits at
   *   the leaf's partition halfway up the door, its `+Y` the vertical turning
   *   axis and its `+X` along the leaf toward the stall's middle; it travels up
   *   to `SWING` degrees.
   * - `rear<k>`: the stall's rear door, hinged at its `+X` partition halfway up
   *   the door with `+X` along the leaf toward `-X`, swinging back toward `-Z`
   *   up to `SWING` degrees, set on its own for loading.
   * - `stall<k>`: the stall's floor at ground level, its frame at the stall's
   *   middle with `+Y` up and `+X` along the model's `+X`, where a horse stands
   *   facing `+Z`; it is the stall's clear width along `X` and its `depth`
   *   along `Z`.
   */
  export type Affordance = `door${number}` | `rear${number}` | `stall${number}`;

  /**
   * The dimensions, metres unless stated:
   *
   * - `pitch`: the distance from one partition to the next, read.
   * - `depth`: a stall's length from the front doors to the rear door.
   * - `height`: the overhead frame's top.
   * - `doorHeight`: the doors' and the partitions' height; `doorFoot`: their foot
   *   above the ground.
   * - `partition`: a partition's and a post's thickness; `leafThickness`: a door
   *   leaf's.
   * - `mass`: the gate's mass per stall, kilograms.
   */
  export type Dimension =
    | "pitch"
    | "depth"
    | "height"
    | "doorHeight"
    | "doorFoot"
    | "partition"
    | "leafThickness"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = {
    pitch: "m",
    depth: "m",
    height: "m",
    doorHeight: "m",
    doorFoot: "m",
    partition: "m",
    leafThickness: "m",
    mass: "kg",
  };

  /**
   * The stall pitch, metres: the 20-stall Derby gate's 65 feet over its 20
   * stalls (Daily Racing Form, "Churchill to debut new 20-stall starting gate
   * for 2020 Kentucky Derby": "The 20-stall gate is 65 feet wide",
   * https://www.drf.com/news/churchill-debut-new-20-stall-starting-gate-2020-kentucky-derby).
   */
  export const PITCH: number = (65 * 0.3048) / 20;

  /**
   * The most stalls a racing gate carries: "up to twenty stalls for racing
   * gates" (US RE40763, Horse race starting gate,
   * https://patents.google.com/patent/USRE40763).
   */
  export const MOST_STALLS: number = 20;

  /**
   * The stalls when none are given: a gate of 14, a common full field and an
   * estimate.
   */
  export const STALLS: number = 14;

  /**
   * A door's opening, degrees: a front leaf lies along its partition at 90,
   * which opens the stall's full clear width; the rear door opens as far.
   */
  export const SWING: number = 90;

  /**
   * The parameters: the stalls, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<
    Record<Exclude<Dimension, "pitch">, number>
  > {
    /**
     * The number of stalls, a whole number from 1 to `MOST_STALLS`; `STALLS`
     * when absent.
     *
     * @minimum 1
     * @maximum 20
     * @multipleOf 1
     */
    stalls?: number;

    /** The model's id, unique in a scene; `startingGate` when absent. */
    id?: string;
  }

  /** The band of each free dimension, every one an estimate (`ESTIMATE`). */
  export const BANDS: Readonly<
    Record<Exclude<Dimension, "pitch">, IAutoMovieArchetypeBand>
  > = {
    depth: AutoMovieArchetypeBand.metres(
      2.6,
      3,
      STARTING_GATE_ESTIMATE_SOURCE,
      true,
    ),
    height: AutoMovieArchetypeBand.metres(
      2.6,
      3,
      STARTING_GATE_ESTIMATE_SOURCE,
      true,
    ),
    doorHeight: AutoMovieArchetypeBand.metres(
      1.2,
      1.5,
      STARTING_GATE_ESTIMATE_SOURCE,
      true,
    ),
    doorFoot: AutoMovieArchetypeBand.metres(
      0.3,
      0.45,
      STARTING_GATE_ESTIMATE_SOURCE,
      true,
    ),
    partition: AutoMovieArchetypeBand.metres(
      0.08,
      0.12,
      STARTING_GATE_ESTIMATE_SOURCE,
      true,
    ),
    leafThickness: AutoMovieArchetypeBand.metres(
      0.03,
      0.05,
      STARTING_GATE_ESTIMATE_SOURCE,
      true,
    ),
    mass: AutoMovieArchetypeBand.of(
      "kg",
      250,
      400,
      AutoMovieArchetypeBand.TYPICAL_MASS,
      true,
    ),
  };
}
