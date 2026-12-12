import type { IAutoMovieVector3 } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { CORD_BANDS } from "../internal/textile-geometry/CORD_BANDS";
import { CORD_UNITS } from "../internal/textile-geometry/CORD_UNITS";
import { createCord } from "../internal/textile-geometry/createCord";

/** Public operations for Auto Movie Archetype Cord. */
export namespace AutoMovieArchetypeCord {
  /**
   * A line held in the hands: a rope or a shoelace.
   *
   * It lies straight on the floor along `X`, centred over the origin, its axis
   * one radius up. The drawn rod is the line at rest, straight and unstrained.
   * The record ({@link IRecord}, `AutoMovieArchetype.record`) publishes that
   * rest centreline, the line's diameter and its mass per metre, so a soft law
   * laying, pulling or knotting the line reads them from the model.
   *
   * @param params The model, and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeCord.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeCord.Affordance,
    AutoMovieArchetypeCord.Dimension
  > {
    return createCord(params, seed);
  }

  /**
   * The lines:
   *
   * - `rope`: a fibre rope pulled hand over hand.
   * - `lace`: a shoelace.
   */
  export type Model = "rope" | "lace";

  /** Every model. */
  export const MODELS: readonly Model[] = ["rope", "lace"];

  /**
   * The affordance ids, `firstEnd` at the `+X` end and `secondEnd` at the `-X`
   * end: each a handle at that end of the line, on its axis, `+X` along the line
   * out past the end and `+Y` up, held round the line's diameter, a rope in a
   * power grip and a lace in a precision pinch.
   */
  export type Affordance = "firstEnd" | "secondEnd";

  /**
   * The free dimensions:
   *
   * - `length`: end to end, metres.
   * - `diameter`: the line's thickness, metres.
   * - `linearMass`: its mass per metre, `kg/m`.
   */
  export type Dimension = "length" | "diameter" | "linearMass";

  /** Each dimension's unit. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = CORD_UNITS;

  /** The parameters: the model and any free dimension fixed inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The line. */
    model: Model;

    /** The model's id, unique in a scene; the model's name when absent. */
    id?: string;
  }

  /** The band of each free dimension, by model. */
  export const BANDS: Readonly<
    Record<Model, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = CORD_BANDS;

  /** What a line is built from, published with the model. */
  export interface IRecord {
    /** The record's kind. */
    kind: "cord";

    /** The line. */
    model: Model;

    /**
     * The rest centreline, straight and unstrained, from `firstEnd` to
     * `secondEnd`, in model space.
     */
    ends: IEnds;

    /** The line's diameter, metres. */
    diameter: number;

    /** The line's mass per metre, kilograms. */
    linearMass: number;
  }

  /** The cord centreline's endpoints in model space. */
  export interface IEnds {
    /** The point carried by the first end. */
    readonly from: IAutoMovieVector3;

    /** The point carried by the second end. */
    readonly to: IAutoMovieVector3;
  }
}
