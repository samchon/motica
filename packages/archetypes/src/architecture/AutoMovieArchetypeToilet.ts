import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createToiletArchetype } from "../internal/mounted-fixtures/createToiletArchetype";

/** Public operations for Auto Movie Archetype Toilet. */
export namespace AutoMovieArchetypeToilet {
  /**
   * A wall-backed toilet with a forward-facing seat and a lowering lid.
   *
   * The open lid moves on its existing hinge to the seat. The seat offer keeps
   * the recorded front edge at the drawn height. The fixture is centred on X,
   * with its back at Z = 0 and its front towards +Z.
   *
   * @param params The scene identifier and any dimensions to fix inside their
   *   bands.
   * @param seed Resolves unspecified values.
   * @returns The admitted fixture or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeToilet.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeToilet.Affordance,
    AutoMovieArchetypeToilet.Dimension
  > {
    return createToiletArchetype(params, seed);
  }

  /**
   * The affordance ids. The toilet stands against the wall at `Z = 0` and faces
   * `+Z`:
   *
   * - `seat`: the seat ring's front edge at the `seat` height, an unrotated seat
   *   frame facing `+Z`, the toilet's `width` wide and `seatDepth` deep back
   *   from that edge.
   * - `lid`: the lid's hinge at the back of the ring, `seatDepth` behind the
   *   seat's front edge at seat height, its `+Y` axis along `X`. The lid stands
   *   open, upright, at rest, and a travel of up to 90 degrees lowers it
   *   forward onto the ring.
   */
  export type Affordance = "lid" | "seat";

  /** The dimensions the author may fix inside the producer's bands. */
  export type Dimension =
    | "length"
    | "mass"
    | "seat"
    | "seatDepth"
    | "tankDepth"
    | "tankTop"
    | "tankWidth"
    | "width";

  /** The numeric overrides and optional scene identifier. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** A unique scene identifier, defaulting to the saved family name. */
    id?: string;
  }
}
