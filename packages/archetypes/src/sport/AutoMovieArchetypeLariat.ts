import { type IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { LARIAT_BANDS } from "../internal/sport-implements/LARIAT_BANDS";
import { LARIAT_COIL } from "../internal/sport-implements/LARIAT_COIL";
import { LARIAT_HONDO } from "../internal/sport-implements/LARIAT_HONDO";
import { LARIAT_SEGMENTS } from "../internal/sport-implements/LARIAT_SEGMENTS";
import { LARIAT_UNITS } from "../internal/sport-implements/LARIAT_UNITS";
import { createLariatArchetype } from "../internal/sport-implements/createLariatArchetype";
import { standingLariatArchetype } from "../internal/sport-implements/standingLariatArchetype";

/** Public operations for Auto Movie Archetype Lariat. */
export namespace AutoMovieArchetypeLariat {
  /**
   * The affordance ids:
   *
   * - `spoke`: the swinging hand's hold on loop and spoke together.
   * - `coils`: the tail the rein hand holds.
   * - `hondo`: the eye the loop runs through.
   * - `loop`: the loop's centre, its `+Y` the loop's normal.
   */
  export type Affordance = "spoke" | "coils" | "hondo" | "loop";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: the whole rope.
   * - `diameter`: the rope's.
   * - `loop`: the open loop's diameter.
   * - `spoke`: from the hondo to the hand.
   * - `mass`: kilograms.
   */
  export type Dimension = "length" | "diameter" | "loop" | "spoke" | "mass";

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `lariat` when absent. */
    id?: string;
  }

  /** The lariat's standing part between two held ends. */
  export interface IStanding {
    /** The rope's points from one end to the other, world metres. */
    points: IAutoMovieVector3[];

    /**
     * Whether the ends are as far apart as the rope is long: straight and
     * tensioned.
     */
    taut: boolean;

    /** How far its middle hangs below the straight line, metres; 0 when taut. */
    sag: number;
  }

  /**
   * A lariat, a roper's catch rope: a loop running through the hondo, the eye
   * tied at the rope's working end, the spoke from the hondo back to the
   * swinging hand, and the coiled tail the other hand holds with the reins.
   *
   * It lies open on the floor: the loop a circle of the drawn diameter centred
   * over the origin in the `XZ` plane, the hondo at its `+Z` point, the spoke
   * running from it along `+Z`, and the coils lying beyond. The rope is rigid
   * here: an act swings, throws and settles the loop by posing it. `spoke` is
   * the swinging hand's hold, at the spoke's far end where the hand takes loop
   * and spoke together; `coils` is the tail the rein hand holds; `hondo` is the
   * eye; `loop` the loop's centre, its `+Y` the loop's normal.
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeLariat.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeLariat.Affordance,
    AutoMovieArchetypeLariat.Dimension
  > {
    return createLariatArchetype(params, seed);
  }

  /** Rods a circle of rope is drawn with. */
  export const SEGMENTS: number = LARIAT_SEGMENTS;

  /** The hondo's length along the rope, metres: an estimate. */
  export const HONDO: number = LARIAT_HONDO;

  /** The coil's radius, metres: an estimate, a hand's coils. */
  export const COIL: number = LARIAT_COIL;

  /** Each dimension's unit. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = LARIAT_UNITS;

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    LARIAT_BANDS;

  /**
   * Lay the standing part of a caught lariat between its two held ends, the
   * horn (or the hand) and the catch on the animal: straight and tensioned once
   * the ends are as far apart as the rope is long, hanging in a catenary of the
   * same length when they are closer.
   *
   * @param from One end, world metres.
   * @param to The other end, world metres.
   * @param length The standing part's length, metres.
   * @param segments How many straight pieces it is laid in.
   * @returns The laid rope or the catenary findings.
   */
  export function standing(
    from: IAutoMovieVector3,
    to: IAutoMovieVector3,
    length: number,
    segments: number | undefined = undefined,
  ): AutoMovieArchetype.IAdmission<IStanding> {
    return standingLariatArchetype(from, to, length, segments);
  }
}
