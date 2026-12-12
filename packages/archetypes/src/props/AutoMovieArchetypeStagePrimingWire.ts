import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { IHandToolDrawParams } from "../internal/hand-tool-geometry/IHandToolDrawParams";
import { createStagePrimingWireArchetype } from "../internal/hand-tool-geometry/createStagePrimingWireArchetype";

/** Public operations for Auto Movie Archetype Stage Priming Wire. */
export namespace AutoMovieArchetypeStagePrimingWire {
  /**
   * Inert priming-wire display prop with a ring pinch and a tip locator.
   *
   * @param params The optional scene ID and any fixed free dimension in metres
   *   or kilograms.
   * @param seed The seed for the recorded recipe. Without a seed, the draw uses
   *   the original defaults.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: Pick<IHandToolDrawParams, "id" | "length" | "mass"> | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStagePrimingWire.Affordance,
    AutoMovieArchetypeStagePrimingWire.Dimension
  > {
    return createStagePrimingWireArchetype(params, seed);
  }

  /**
   * The affordance ids. The wire stands along `+Y` with its ring at the bottom:
   *
   * - `grip`: the ring's centre, a handle a finger and thumb pinch in a precision
   *   grip across the wire, the ring's diameter long. Its `+Y` points along
   *   `+X` and its `+X` up; the grasp repeats after half a turn.
   * - `face`: the stem's point at the wire's `length`, an unrotated working
   *   surface whose `+Y` runs out along the stem, pushed through a vent to
   *   prick the cartridge.
   */
  export type Affordance = "face" | "grip";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "length" | "mass";
}
