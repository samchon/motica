import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { KETTLEBELL_BANDS } from "../internal/load-models/KETTLEBELL_BANDS";
import { KETTLEBELL_UNITS } from "../internal/load-models/KETTLEBELL_UNITS";
import { KETTLEBELL_WINDOW } from "../internal/load-models/KETTLEBELL_WINDOW";
import { createKettlebellArchetype } from "../internal/load-models/createKettlebellArchetype";

/** Constructs the kettlebell archetype from its recipe. */
export namespace AutoMovieArchetypeKettlebell {
  /**
   * A kettlebell: a round body with a handle looped over its top, held in one
   * hand or both.
   *
   * It stands on the floor at the origin, the body a ball whose lowest point is
   * the origin, the handle a level bar along `X` at the top joined to the body
   * by two uprights. A competition bell has one size for every mass, so the
   * mass does not change the shape. `grip` is the handle's bar, taken from
   * above.
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeKettlebell.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeKettlebell.Affordance,
    AutoMovieArchetypeKettlebell.Dimension
  > {
    return createKettlebellArchetype(params, seed);
  }

  /**
   * The kinds of kettlebell: `competition`, a competition bell of one size for
   * every mass.
   */
  export type Kind = "competition";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["competition"];

  /**
   * The handle's clear width between its horns, metres. An estimate, not read
   * at a source: room for one hand, or two side by side with the thumbs over.
   */
  export const WINDOW: number = KETTLEBELL_WINDOW;

  /** The affordance ids: `grip`, the handle's level bar, taken from above. */
  export type Affordance = "grip";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: from the floor to the handle's top.
   * - `diameter`: the body's.
   * - `handleDiameter`: the handle's thickness.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "diameter" | "handleDiameter" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = KETTLEBELL_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which kettlebell; `competition` when absent. */
    kind?: Kind;

    /** The model's id, unique in a scene; `kettlebell` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = KETTLEBELL_BANDS;
}
