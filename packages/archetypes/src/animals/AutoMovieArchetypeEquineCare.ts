import type {
  IAutoMovieAffordance,
  IAutoMovieTransform,
} from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import { ofEquineCareArchetype } from "../internal/quadruped-anatomy/ofEquineCareArchetype";

/**
 * The places a handler touches when caring for an equid, read from its parts:
 * each side of the barrel to brush, the poll a headstall crosses, the head's
 * socket a halter is put on, the trunk's socket a saddle is laid on, and each
 * hoof to hold up.
 *
 * Each care point is a contact on the surface of one part, its frame's +Y the
 * outward normal and +X the direction a brush strokes along the coat (backward
 * along the barrel) or the bar's axis for a held hoof. A point is carried by
 * its part, so in any posed sample of the equid its frame is the rest frame
 * moved by that part's own rigid change.
 */
export namespace AutoMovieArchetypeEquineCare {
  /** The care points of one equid and their posed frames. */
  export interface IPoints {
    /** The care points at rest, model space. */
    affordances: readonly IAutoMovieAffordance[];

    /** A care point's world frame in a posed sample, or the unknown point. */
    frame(
      sample: AutoMovieArchetypeRide.IPose<string, string>,
      id: string,
    ): AutoMovieArchetype.IAdmission<IAutoMovieTransform>;
  }

  /**
   * Read an equid's care points.
   *
   * @param animal The equid at rest.
   * @returns Its care points.
   */
  export function of(
    animal: Pick<AutoMovieArchetype, "archetype" | "record" | "parts">,
  ): IPoints {
    return ofEquineCareArchetype(animal);
  }
}
