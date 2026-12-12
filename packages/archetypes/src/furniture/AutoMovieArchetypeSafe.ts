import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { SAFE_BANDS } from "../internal/storage-mechanisms/SAFE_BANDS";
import { SAFE_UNITS } from "../internal/storage-mechanisms/SAFE_UNITS";
import { createSafeArchetype } from "../internal/storage-mechanisms/createSafeArchetype";

/** Constructs a closed steel safe with a fixed front-door hinge frame. */
export namespace AutoMovieArchetypeSafe {
  /**
   * Build a closed steel safe with its back at model Z zero.
   *
   * The body is centred in X and rests on the floor. The front door fills the
   * opening between the two stiles and two horizontal rails.
   *
   * @param params Optional hinge side, scene object ID and dimensions equal to
   *   their recorded band values.
   * @param seed Numeric seed for omitted dimensions. This model's bands have
   *   equal endpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeSafe.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSafe.Affordance,
    AutoMovieArchetypeSafe.Dimension
  > {
    return createSafeArchetype(params, seed);
  }

  /**
   * `door` names the resting hinge frame on the selected side. The frame has no
   * authored travel.
   */
  export type Affordance = "door";

  /**
   * Outside height, width and depth, door opening height and width and slab
   * thickness in metres. `mass` is in kilograms.
   */
  export type Dimension =
    | "height"
    | "width"
    | "depth"
    | "clearHeight"
    | "clearWidth"
    | "door"
    | "mass";

  /** Metres for body and door geometry, kilograms for body mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SAFE_UNITS;

  /** Optional scene object ID, hinge side and values equal to the model's bands. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** `left` places the hinge on `-X` and `right` on `+X`. Defaults to `right`. */
    hinge?: "left" | "right";

    /** Scene object ID, defaulting to `safe`. */
    id?: string;
  }

  /**
   * Fixed outside dimensions, door opening, slab thickness and mass from the
   * BFX6030 catalogue record.
   */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    SAFE_BANDS;
}
