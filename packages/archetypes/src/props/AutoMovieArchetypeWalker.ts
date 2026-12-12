import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createWalkerArchetype } from "../internal/mobility-aid-geometry/createWalkerArchetype";
import { type AutoMovieArchetypeMobilityAid } from "./AutoMovieArchetypeMobilityAid";

/** Public operations for Auto Movie Archetype Walker. */
export namespace AutoMovieArchetypeWalker {
  /**
   * A four-legged walking frame with a paired hand-grip and a central floor
   * reference.
   *
   * @param params The optional identifier, the admitted settings and any fixed
   *   dimensions in the inherited units.
   * @param seed Draws remaining dimensions and any model choice. Omit it for
   *   the first model and band midpoints.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeWalker.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeWalker.Affordance,
    AutoMovieArchetypeWalker.Dimension
  > {
    return createWalkerArchetype(params, seed);
  }

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "depth" | "diameter" | "height" | "mass" | "width";

  /**
   * The affordance ids. The frame stands on four legs with its open back toward
   * `-Z`, where the user stands, and its front bar on `+Z`:
   *
   * - `leftGrip`, `rightGrip`: the side rails' tops on `+X` and `-X` at the
   *   handle `height`, handles the hands hold in a power grip round the tube's
   *   `diameter`. Each runs the frame's depth, framed at its middle with `+Y`
   *   up and `+X` along `+Z`; any turn about it is the same grasp.
   * - `tip`: the floor reference at the model's origin, between the legs, a
   *   surface whose `+Y` points down onto the floor.
   */
  export type Affordance = "leftGrip" | "rightGrip" | "tip";

  /** The admitted settings and optional model ID. */
  export type IParams = Pick<
    AutoMovieArchetypeMobilityAid.IParams,
    "id" | "height" | "diameter" | "width" | "depth" | "model"
  >;
}
