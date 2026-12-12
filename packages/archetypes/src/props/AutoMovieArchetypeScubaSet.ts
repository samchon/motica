import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { SCUBA_SET_BANDS } from "../internal/wearable-geometry/SCUBA_SET_BANDS";
import { SCUBA_SET_UNITS } from "../internal/wearable-geometry/SCUBA_SET_UNITS";
import { createScubaSetArchetype } from "../internal/wearable-geometry/createScubaSetArchetype";

/** Constructs the scuba set archetype from its recipe. */
export namespace AutoMovieArchetypeScubaSet {
  /**
   * A scuba cylinder on a buoyancy jacket, with its first-stage regulator. Its
   * origin is the jacket's back plate centre, `+Z` out of the diver's back and
   * `+Y` toward the head. `wear` is the jacket's inside, `+Y` toward the
   * diver's back; `regulator` is the second stage the mouth takes.
   *
   * @param params Scene identity and dimensions within their bands.
   * @param seed Draws free dimensions within their bands.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeScubaSet.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeScubaSet.Affordance,
    AutoMovieArchetypeScubaSet.Dimension
  > {
    return createScubaSetArchetype(params, seed);
  }

  /* The scuba set's dimensions and socket. */
  /**
   * The affordance ids. The set's origin is the jacket's back plate centre,
   * `+Z` out of the diver's back and `+Y` toward the head:
   *
   * - `wear`: the jacket's inside, 6 cm behind the plate, a socket whose `+Y`
   *   points toward the diver's back along `-Z` and whose `+X` runs toward the
   *   head. It seats on the wearer's back.
   * - `regulator`: the second stage the mouth takes, an unrotated socket 0.1 m to
   *   `+X`, 5 cm above half the cylinder's `length` and 0.15 m from the plate
   *   along `-Z`, toward the diver.
   */
  export type Affordance = "wear" | "regulator";

  /** The cylinder's length and diameter, and the set's mass. */
  export type Dimension = "length" | "diameter" | "mass";

  /** Scene identity and fixed dimensions. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene subject id. */
    id?: string;
  }

  /** Units of each dimension. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SCUBA_SET_UNITS;

  /** Staged bands. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    SCUBA_SET_BANDS;
}
