import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { LongImplementDrawModel } from "../internal/hand-tool-geometry/LongImplementDrawModel";
import { createFishingRodArchetype } from "../internal/hand-tool-geometry/createFishingRodArchetype";

/** Creates a Daiwa Ninja X spinning rod archetype standing on its butt. */
export namespace AutoMovieArchetypeFishingRod {
  /**
   * Fishing rod standing on its butt, with a lower grip and an axial tip.
   *
   * @param params The optional scene ID, shaft diameter in metres and Daiwa
   *   model of the rendered rod.
   * @param seed The seed for the recorded recipe. Without a seed, the draw uses
   *   the original defaults.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeFishingRod.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeFishingRod.Affordance,
    AutoMovieArchetypeFishingRod.Dimension
  > {
    return createFishingRodArchetype(params, seed);
  }

  /* The contacts and dimensions of {@link AutoMovieArchetypeFishingRod}. */
  /** The original producer parameters. */
  export interface IParams {
    /** The fishing rod identifier, unique within its scene. */
    id?: string;
    /** The shaft diameter in metres when fixed by the author. */
    shaftDiameter?: number;
    /** The Daiwa Ninja X spinning rod model; omitted for seeded selection. */
    model?: LongImplementDrawModel;
  }

  /**
   * The affordance ids. The rod stands on its butt along `+Y`:
   *
   * - `grip`: the rod's lowest 0.12 m from the butt, a handle one hand holds in a
   *   power grip round the `shaftDiameter`. Its frame sits on the axis at the
   *   grip's middle, with `+X` up the rod and `+Y` toward `-Z`; any turn about
   *   it is the same grasp.
   * - `tip`: the rod's end at its `length`, an unrotated working surface whose
   *   `+Y` runs out along the rod, the point a cast swings.
   */
  export type Affordance = "grip" | "tip";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "length" | "mass" | "shaftDiameter";
}
