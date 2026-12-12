import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createTrafficConeArchetype } from "../internal/street-fixtures/createTrafficConeArchetype";

/** Public operations for Auto Movie Archetype Traffic Cone. */
export namespace AutoMovieArchetypeTrafficCone {
  /**
   * A stepped traffic cone with its top grasp and square base on the pavement.
   *
   * The Brimar proportions shape the cone after the chosen height class and its
   * original mass draw. The lowest point of the fixture stands on Y = 0.
   *
   * @param params The scene identifier, model choice and supported dimension
   *   overrides.
   * @param seed Resolves unspecified values.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeTrafficCone.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeTrafficCone.Affordance,
    AutoMovieArchetypeTrafficCone.Dimension
  > {
    return createTrafficConeArchetype(params, seed);
  }

  /**
   * The MUTCD's traffic cone classes (2009 MUTCD Section 6F.64), each fixing
   * the cone's `height`:
   *
   * - `cone 18 in`: the 18 in cone; the default.
   * - `cone 28 in`: the 28 in cone.
   */
  export type Model = "cone 18 in" | "cone 28 in";

  /**
   * The affordance id `top`: the cone's tip at its `height`, a handle one hand
   * grips in a power grip to lift or carry the cone. Its frame sits on the axis
   * with `+X` up the cone and `+Y` along `+Z`; any turn about the axis is the
   * same grasp.
   */
  export type Affordance = "top";

  /** The dimensions an author may fix, in the same units. */
  export type Fixed = "mass";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "height" | "mass";

  /**
   * The numeric overrides and optional scene identifier. The model fixes the
   * height class.
   */
  export interface IParams extends Partial<Record<Fixed, number>> {
    /** A unique scene identifier, defaulting to the saved family name. */
    id?: string;

    /** The road-class model, drawn from the seed when omitted. */
    model?: Model;
  }
}
