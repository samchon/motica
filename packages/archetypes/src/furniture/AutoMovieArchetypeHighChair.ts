import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { HIGH_CHAIR_BANDS } from "../internal/seat-geometry/HIGH_CHAIR_BANDS";
import { HIGH_CHAIR_UNITS } from "../internal/seat-geometry/HIGH_CHAIR_UNITS";
import { createHighChairArchetype } from "../internal/seat-geometry/createHighChairArchetype";

/** Constructs a floor-standing high chair with a front-edge seat contact. */
export namespace AutoMovieArchetypeHighChair {
  /**
   * Build a high chair with a seat shell, back and four splayed legs.
   *
   * The floor is model Y zero and the chair faces `+Z`. The ANTILOP footprint
   * is 0.56 by 0.59 metres and the seat is 0.54 metres high. The model exposes
   * one seat contact and its supporting geometry.
   *
   * @param params Optional object ID and finite dimensions inside their bands.
   *   The ID defaults to `highChair`.
   * @param seed Numeric seed for omitted dimensions. Without it, the mass
   *   defaults to 3.25 kilograms.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeHighChair.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeHighChair.Affordance,
    AutoMovieArchetypeHighChair.Dimension
  > {
    return createHighChairArchetype(params, seed);
  }

  /** The level `seat` contact at the centre of the shell's forward edge. */
  export type Affordance = "seat";

  /**
   * The floor footprint uses `width` and `depth`. `height` reaches the top of
   * the back. `seatHeight`, `seatWidth` and `seatDepth` describe the supporting
   * shell. Geometry is in metres and mass is in kilograms.
   */
  export type Dimension =
    | "width"
    | "depth"
    | "height"
    | "seatHeight"
    | "seatWidth"
    | "seatDepth"
    | "mass";

  /** Uses metres for the chair and seat geometry and kilograms for body mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = HIGH_CHAIR_UNITS;

  /**
   * Optional object ID and fixed values in the ANTILOP bands. Equal geometric
   * endpoints select the recorded measurement.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene object ID, defaulting to `highChair`. */
    id?: string;
  }

  /**
   * Recorded ANTILOP footprint and seat geometry with a provisional empty mass
   * interval.
   */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    HIGH_CHAIR_BANDS;
}
