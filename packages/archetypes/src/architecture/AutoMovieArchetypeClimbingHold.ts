import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { CLIMBING_HOLD_BANDS } from "../internal/mounted-fixtures/CLIMBING_HOLD_BANDS";
import { CLIMBING_HOLD_UNITS } from "../internal/mounted-fixtures/CLIMBING_HOLD_UNITS";
import { createClimbingHoldArchetype } from "../internal/mounted-fixtures/createClimbingHoldArchetype";

/**
 * Creates a deterministic climbing hold fixture and exposes its construction
 * parameters.
 */
export namespace AutoMovieArchetypeClimbingHold {
  /**
   * A wall-mounted climbing ledge with a lip grip and a separate flat toe
   * patch.
   *
   * The mounting face lies at Z = 0, the base is at Y = 0, and the occupied
   * rectangle projects along +Z toward the performer. Width runs along X. The
   * grip lies along the upper lip and the toe patch is the whole top face.
   *
   * @param params The optional scene identifier and fixed dimensions.
   * @param seed The seed for any unspecified size or mass.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeClimbingHold.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeClimbingHold.Affordance,
    AutoMovieArchetypeClimbingHold.Dimension
  > {
    return createClimbingHoldArchetype(params, seed);
  }

  /* The ledge's dimensions, scene placement inputs and named actor contacts. */
  /**
   * The affordance ids:
   *
   * - `grip`: the ledge's upper front lip, `depth` out from the wall at the top
   *   `rise`, a handle the fingers hook over in a hook grip along the ledge's
   *   whole `width`. Its frame sits at the lip's middle with `+X` along it and
   *   `+Y` out along `+Z`; the grasp exists at one turn only.
   * - `toe`: the ledge's whole top face, an unrotated surface frame at its centre
   *   with `+Y` up, `width` along `X` by `depth` along `Z`, where a foot
   *   stands.
   */
  export type Affordance = "grip" | "toe";

  /**
   * Width along X, rise along Y and projected depth along Z in metres, plus
   * mass in kilograms.
   */
  export type Dimension = "width" | "rise" | "depth" | "mass";

  /** The dimensions the author fixes inside the corresponding bands. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The scene's model identifier, `climbingHold` when omitted. */
    id?: string;
  }

  /** Units recorded in the model's draw provenance. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = CLIMBING_HOLD_UNITS;

  /** Authored size limits for the coarse set geometry. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    CLIMBING_HOLD_BANDS;
}
