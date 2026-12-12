import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { ILongImplementDrawParams } from "../internal/hand-tool-geometry/ILongImplementDrawParams";
import { createStageTrailHandspikeArchetype } from "../internal/hand-tool-geometry/createStageTrailHandspikeArchetype";

/** Public operations for Auto Movie Archetype Stage Trail Handspike. */
export namespace AutoMovieArchetypeStageTrailHandspike {
  /**
   * Inert handspike display prop with a shaft hold and an end marker.
   *
   * @param params The optional scene ID and any fixed free dimension in metres
   *   or kilograms.
   * @param seed The seed for the recorded recipe. Without a seed, the draw uses
   *   the original defaults.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: Pick<ILongImplementDrawParams, "id" | "length" | "mass"> | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageTrailHandspike.Affordance,
    AutoMovieArchetypeStageTrailHandspike.Dimension
  > {
    return createStageTrailHandspikeArchetype(params, seed);
  }

  /**
   * The affordance ids. The handspike stands along `+Y` with its conical lower
   * end at the origin:
   *
   * - `face`: the lower end at the origin, the face set under a gun's trail to
   *   lever it, its `+Y` pointing down out of the end.
   * - `shaft`: the long taper above the 9.5 in cone, a bar both hands hold in a
   *   two-hand grip round its mean diameter, framed at its middle with `+X` up
   *   the lever and `+Y` toward `-Z`; any turn about it is the same grasp.
   */
  export type Affordance = "face" | "shaft";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "length" | "mass";
}
