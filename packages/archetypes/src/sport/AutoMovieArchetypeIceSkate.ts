import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createIceSkateArchetype } from "../internal/sport-implements/createIceSkateArchetype";

/** Public operations for Auto Movie Archetype Ice Skate. */
export namespace AutoMovieArchetypeIceSkate {
  /**
   * One coarse hockey skate, resting on the runner with the toe toward +Z. Its
   * intended foot length and runner length are from the CCM 2016 size guide.
   * The boot, holder and steel cross section use provisional outer dimensions.
   * https://www.iceglace.com/catalogues/Catalogue_ICE_CCM_2016.pdf
   *
   * @param params The scene id and optional mass in kilograms.
   * @param seed Draws the mass if the author leaves it open.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeIceSkate.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<AutoMovieArchetypeIceSkate.Affordance, "mass"> {
    return createIceSkateArchetype(params, seed);
  }

  /**
   * The affordance ids, each an unrotated socket frame with `+Y` up:
   *
   * - `boot`: the top of the boot's sole under the heel, a quarter of the foot's
   *   length behind the boot's middle, where the wearer's foot seats.
   * - `blade`: the runner's lowest line at its middle, the model's origin, where
   *   the skate meets the ice.
   * - `leftEdge`, `rightEdge`: the runner's two lower edges at its middle, half
   *   the steel's thickness to `+X` and `-X`, the left and right of a skater
   *   facing the toe; a skater carves on one of them.
   */
  export type Affordance = "boot" | "blade" | "leftEdge" | "rightEdge";

  /** A scene id and optional fixed mass in kilograms. */
  export interface IParams {
    /** Scene id, unique when staging more than one skate. */
    id?: string;

    /**
     * Mass in kilograms, drawn from the documented provisional band when
     * absent.
     */
    mass?: number;
  }
}
