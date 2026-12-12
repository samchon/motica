import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { FINGER_RING_BANDS } from "../internal/wearable-geometry/FINGER_RING_BANDS";
import { FINGER_RING_UNITS } from "../internal/wearable-geometry/FINGER_RING_UNITS";
import { createFingerRingArchetype } from "../internal/wearable-geometry/createFingerRingArchetype";

/** Constructs a plain finger ring with an axial socket and top pinch. */
export namespace AutoMovieArchetypeFingerRing {
  /**
   * Build a plain ring centred in the model XY plane.
   *
   * The `wear` socket faces along the hole toward `+Z`. The `hold` pinches the
   * band at its upper side with an aperture equal to wire diameter.
   *
   * @param params Optional scene ID and finite inner circumference, wire diameter
   *   and mass. The ID defaults to `fingerRing`.
   * @param seed Numeric seed for omitted values. The seedless nominal inner
   *   circumference is 0.0605 metres, with 0.002 metre wire.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeFingerRing.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeFingerRing.Affordance,
    AutoMovieArchetypeFingerRing.Dimension
  > {
    return createFingerRingArchetype(params, seed);
  }

  /** Axial finger `wear` socket at the hole centre and top `hold` at the band. */
  export type Affordance = "wear" | "hold";

  /**
   * Nominal inner circumference and wire diameter in metres, and mass in
   * kilograms.
   */
  export type Dimension = "circumference" | "wire" | "mass";

  /** Units for the circumference, wire diameter and whole ring mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = FINGER_RING_UNITS;

  /**
   * Optional scene ID and finite nominal inner circumference, wire diameter and
   * mass within their bands.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene object ID, defaulting to `fingerRing`. */
    id?: string;
  }

  /** The source bands for inner circumference, wire diameter and gold-band mass. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    FINGER_RING_BANDS;
}
