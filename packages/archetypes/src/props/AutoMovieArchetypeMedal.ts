import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { MEDAL_BANDS } from "../internal/wearable-geometry/MEDAL_BANDS";
import { MEDAL_UNITS } from "../internal/wearable-geometry/MEDAL_UNITS";
import { createMedalArchetype } from "../internal/wearable-geometry/createMedalArchetype";

/** Constructs a hanging ribbon medal with a ribbon pinch and rear disc socket. */
export namespace AutoMovieArchetypeMedal {
  /**
   * Build a medal hanging along `-Y` from the ribbon top at the origin.
   *
   * The disc faces `+Z`. The `hold` pinches the ribbon 0.02 metres above the
   * disc. The `wear` socket faces `-Z` from the disc back.
   *
   * @param params Optional scene ID and finite ribbon length, disc diameter or
   *   mass in their bands. The ID defaults to `medal`.
   * @param seed Numeric seed for omitted values. Seedless dimensions are a 0.45
   *   metre ribbon and a 0.0775 metre disc diameter.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeMedal.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeMedal.Affordance,
    AutoMovieArchetypeMedal.Dimension
  > {
    return createMedalArchetype(params, seed);
  }

  /** Pinch `hold` on the ribbon above the disc and rear disc `wear` socket. */
  export type Affordance = "hold" | "wear";

  /** Ribbon length and disc diameter in metres, and assembled mass in kilograms. */
  export type Dimension = "diameter" | "ribbon" | "mass";

  /** Units of the two metric dimensions and the whole medal's mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = MEDAL_UNITS;

  /**
   * Optional scene ID and finite diameter, ribbon length or mass in their
   * bands.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene object ID, defaulting to `medal`. */
    id?: string;
  }

  /**
   * Admitted ribbon lengths and disc sizes in metres and whole masses in
   * kilograms.
   */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    MEDAL_BANDS;
}
