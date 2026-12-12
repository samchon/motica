import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { PUTTING_GREEN_CUP_DEPTH } from "../internal/field-and-court/PUTTING_GREEN_CUP_DEPTH";
import { PUTTING_GREEN_CUP_DIAMETER } from "../internal/field-and-court/PUTTING_GREEN_CUP_DIAMETER";
import { createPuttingGreenArchetype } from "../internal/field-and-court/createPuttingGreenArchetype";

/** Public operations for Auto Movie Archetype Putting Green. */
export namespace AutoMovieArchetypePuttingGreen {
  /**
   * A square putting green with its cup at the centre, the putting surface at Y
   * = 0 and the turf below it.
   *
   * The turf is sixteen convex sectors running from the cup's wall out to the
   * square's edge, so the cup is an open hole a rolling ball can fall into,
   * with a bottom at the rule's depth. `green` is the putting surface and `cup`
   * the hole's centre on it.
   *
   * @param params The model's id.
   * @param seed The seed that draws the green's side within its band; absent,
   *   the middle.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypePuttingGreen.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<AutoMovieArchetypePuttingGreen.Affordance, "side"> {
    return createPuttingGreenArchetype(params, seed);
  }

  /** `green`, the putting surface at Y = 0; `cup`, the hole's centre on it. */
  export type Affordance = "green" | "cup";

  /** Only the model's scene id; no dimension can be overridden. */
  export interface IParams {
    /** The model's id, unique in a scene; `puttingGreen` when absent. */
    id?: string;
  }

  /** The hole's diameter, metres: Rules of Golf definition of Hole, 4.25 in. */
  export const CUP_DIAMETER: number = PUTTING_GREEN_CUP_DIAMETER;

  /** The hole's depth, metres: Rules of Golf definition of Hole, at least 4 in. */
  export const CUP_DEPTH: number = PUTTING_GREEN_CUP_DEPTH;
}
