import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createGolfTeeArchetype } from "../internal/sport-implements/createGolfTeeArchetype";

/** The exposed portion of a planted golf tee. */
export namespace AutoMovieArchetypeGolfTee {
  /**
   * Build a round stem and a shallow seat that supports the ball above the turf.
   * The buried part is outside the model. The origin is the turf line.
   *
   * @param params The scene id and any fixed seat height.
   * @param seed Draws the seat height within its range when omitted.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeGolfTee.IParams = {},
    seed?: number,
  ): AutoMovieArchetype.IConstruction<"seat", AutoMovieArchetypeGolfTee.Dimension> {
    return createGolfTeeArchetype(params, seed);
  }

  /** The seat height above the turf in metres and estimated wood mass in kilograms. */
  export type Dimension = "height" | "mass";

  /** Exposed tee dimensions and identity. */
  export interface IParams {
    /** A unique prop id. */
    id?: string;

    /** Height of the ball's lower pole above the turf, in metres. */
    height?: number;
  }
}
