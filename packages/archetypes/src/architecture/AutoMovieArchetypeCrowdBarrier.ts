import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { CROWD_BARRIER_ESTIMATES } from "../internal/street-fixtures/CROWD_BARRIER_ESTIMATES";
import { createCrowdBarrierArchetype } from "../internal/street-fixtures/createCrowdBarrierArchetype";

/** Public operations for Auto Movie Archetype Crowd Barrier. */
export namespace AutoMovieArchetypeCrowdBarrier {
  /**
   * A steel crowd barrier with feet, pickets and an accessible upper rail.
   *
   * The frame's drawn height, tube size and picket spacing place a grip on its
   * real upper rail. The object stands on Y = 0 and is approached from +Z.
   *
   * @param params The scene identifier and any dimensions to fix inside their
   *   bands.
   * @param seed Resolves unspecified values.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeCrowdBarrier.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCrowdBarrier.Affordance,
    AutoMovieArchetypeCrowdBarrier.Dimension
  > {
    return createCrowdBarrierArchetype(params, seed);
  }

  /**
   * The affordance id `rail`: the barrier's top rail, its axis one tube radius
   * below `height`, a bar a hand grips in a power grip round the `tube`'s
   * diameter or a person leans on. It runs the barrier's `length` less one tube
   * at each end, framed at its middle with `+Y` up and `+X` along the rail; any
   * turn about it is the same grasp. The barrier is approached from `+Z`.
   */
  export type Affordance = "rail";

  /** The dimensions the author may fix inside the producer's bands. */
  export type Dimension = "height" | "length" | "mass" | "spacing" | "tube";

  /** The numeric overrides and optional scene identifier. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** A unique scene identifier, defaulting to the saved family name. */
    id?: string;
  }

  /** The estimated feet, bottom-rail height and picket diameter, metres. */
  export const ESTIMATES: Readonly<IEstimates> = CROWD_BARRIER_ESTIMATES;

  /** The barrier's estimated construction sizes, the shape of `ESTIMATES`. */
  export interface IEstimates {
    /** Each foot's length, front to back, metres. */
    foot: number;

    /** The bottom rail's height, metres. */
    bottomRail: number;

    /** Each picket's diameter, metres. */
    picket: number;
  }
}
