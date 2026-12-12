import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { KERB_BANDS } from "../internal/street-fixtures/KERB_BANDS";
import { KERB_KINDS } from "../internal/street-fixtures/KERB_KINDS";
import { KERB_UNITS } from "../internal/street-fixtures/KERB_UNITS";
import { createKerb } from "../internal/street-fixtures/createKerb";

/** Public operations for Auto Movie Archetype Kerb. */
export namespace AutoMovieArchetypeKerb {
  /**
   * The kinds:
   *
   * - `kerb`: a road kerb unit, its upstand the step's height.
   * - `step`: a single free-standing step, its riser the step's height.
   */
  export type Kind = "kerb" | "step";

  /**
   * The affordance ids:
   *
   * - `top`: the top face, facing up.
   * - `edge`: the top's front edge along `+X`, `+Z` out of the face below.
   */
  export type Affordance = "top" | "edge";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the top above the ground, a kerb's upstand or a step's riser.
   * - `depth`: the top front to back, a kerb's width or a step's tread.
   * - `length`: along `X`.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "depth" | "length" | "mass";

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which one. */
    kind: Kind;

    /** The model's id, unique in a scene; `kerb` when absent. */
    id?: string;
  }

  /**
   * A single raised step a foot goes up or over: a road kerb or a free-standing
   * step.
   *
   * It stands on the ground centred on `X` with its back face at the origin's
   * `Z` and its front face toward `+Z`, the side it is approached from, its top
   * at the drawn height. `top` is the top face, facing up, where a foot lands;
   * `edge` the top's front edge, along `+X` with `+Y` up and `+Z` out of the
   * face below, which a foot clears going up or a stepping-over act clears
   * going across.
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeKerb.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeKerb.Affordance,
    AutoMovieArchetypeKerb.Dimension
  > {
    return createKerb(params, seed);
  }

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = KERB_KINDS;

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = KERB_UNITS;

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = KERB_BANDS;
}
