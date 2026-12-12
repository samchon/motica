import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createFireHydrantArchetype } from "../internal/street-fixtures/createFireHydrantArchetype";

/** Public operations for Auto Movie Archetype Fire Hydrant. */
export namespace AutoMovieArchetypeFireHydrant {
  /**
   * A ground-standing hydrant with one pumper and two hose socket frames, plus
   * its operating nut.
   *
   * The pumper points toward +Z and the hose sockets toward each side. All
   * three sockets sit on their corresponding nozzle faces. The lowest point of
   * the fixture stands on Y = 0.
   *
   * @param params The scene identifier and any dimensions to fix inside their
   *   bands.
   * @param seed Resolves unspecified values.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeFireHydrant.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeFireHydrant.Affordance,
    AutoMovieArchetypeFireHydrant.Dimension
  > {
    return createFireHydrantArchetype(params, seed);
  }

  /**
   * The affordance ids. The outlets stand at the nozzles' height
   * (`nozzleHeight`), and each outlet is a socket a hose couples onto, its `+Y`
   * pointing out of the opening:
   *
   * - `pumper`: the large pumper outlet's mouth on `+Z`, `pumperReach` out from
   *   the barrel's axis.
   * - `hoseLeft`, `hoseRight`: the two hose outlets' mouths on `+X` and `-X`,
   *   `hoseReach` out from the axis.
   * - `nut`: the operating nut's top at `height`, an unrotated knob frame with
   *   `+Y` up that a hydrant wrench turns to open the valve.
   */
  export type Affordance = "hoseLeft" | "hoseRight" | "nut" | "pumper";

  /** The dimensions the author may fix inside the producer's bands. */
  export type Dimension =
    | "diameter"
    | "height"
    | "hoseReach"
    | "mass"
    | "nozzleHeight"
    | "pumperReach";

  /** The numeric overrides and optional scene identifier. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** A unique scene identifier, defaulting to the saved family name. */
    id?: string;
  }
}
