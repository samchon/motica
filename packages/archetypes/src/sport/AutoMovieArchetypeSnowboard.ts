import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createSnowboardArchetype } from "../internal/sport-implements/createSnowboardArchetype";

/** Public operations for Auto Movie Archetype Snowboard. */
export namespace AutoMovieArchetypeSnowboard {
  /**
   * A coarse snowboard with distinct binding sites and visible raised ends. The
   * nose is along -Z. The waist, length and stance width follow Burton's 154 cm
   * Custom Camber. Adjacent panels share section vertices. Tip widths,
   * thickness and rise are provisional. Bindings are simple contact pads.
   * https://www.burton.com/en-us/products/mens-burton-custom-camber-snowboard-106881
   *
   * @param params Optional scene id and mass in kilograms.
   * @param seed Draws the mass if the author leaves it open.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeSnowboard.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<AutoMovieArchetypeSnowboard.Affordance, "mass"> {
    return createSnowboardArchetype(params, seed);
  }

  /**
   * The affordance ids, each an unrotated frame with `+Y` up:
   *
   * - `deck`: the board's top at its waist, the centre, 0.25 m wide along `X` and
   *   the middle two thirds of the 1.54 m length along `Z`.
   * - `frontBinding`, `rearBinding`: the tops of the binding pads, 0.53 m apart
   *   about the centre, the front one toward the nose on `-Z`, where the
   *   rider's feet stand. Each is the waist's width along `X` and 0.12 m along
   *   `Z`.
   * - `leftEdge`, `rightEdge`: the base's side edges at the waist on `+X` and
   *   `-X`, socket points at snow level, the edges a turning rider sets the
   *   board on.
   */
  export type Affordance =
    | "deck"
    | "frontBinding"
    | "rearBinding"
    | "leftEdge"
    | "rightEdge";

  /** Optional scene identity and fixed mass. */
  export interface IParams {
    /** Scene id, unique if a scene has multiple snowboards. */
    id?: string;

    /**
     * Mass in kilograms. Drawn from the documented provisional band when
     * absent.
     */
    mass?: number;
  }
}
