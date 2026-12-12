import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { HATCH_BANDS } from "../internal/building-openings/HATCH_BANDS";
import { HATCH_UNITS } from "../internal/building-openings/HATCH_UNITS";
import { createHatchArchetype } from "../internal/building-openings/createHatchArchetype";

/**
 * Constructs a steel roof hatch with a hinged cover, underside push site and
 * fixed opening.
 */
export namespace AutoMovieArchetypeHatch {
  /**
   * Build a steel roof hatch with its curb at model Y zero.
   *
   * The `hinge` runs along the `-Z` curb and turns the cover through 70 degrees
   * around `-X`, raising the `+Z` edge. The underside `push` travels with the
   * cover. The opening stays on the fixed curb plane.
   *
   * @param params Optional scene ID and finite mass within the band. The default
   *   ID is `hatch`.
   * @param seed Numeric seed for omitted mass. Omission uses 66.5 kilograms.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeHatch.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeHatch.Affordance,
    AutoMovieArchetypeHatch.Dimension
  > {
    return createHatchArchetype(params, seed);
  }

  /** Cover `hinge`, its moving underside `push`, and fixed roof `opening`. */
  export type Affordance = "hinge" | "push" | "opening";

  /** The hatch's authorable whole mass in kilograms. */
  export type Dimension = "mass";

  /** Kilograms for the hatch's mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = HATCH_UNITS;

  /** Optional scene ID and finite mass in the hatch band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene object ID, defaulting to `hatch`. */
    id?: string;
  }

  /** The admitted 50 to 83 kilogram range for the fixed roof hatch. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    HATCH_BANDS;
}
