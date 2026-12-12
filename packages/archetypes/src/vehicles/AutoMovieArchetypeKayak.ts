import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { KAYAK_BANDS } from "../internal/watercraft-geometry/KAYAK_BANDS";
import { KAYAK_UNITS } from "../internal/watercraft-geometry/KAYAK_UNITS";
import { createKayakArchetype } from "../internal/watercraft-geometry/createKayakArchetype";

/** The canonical producer and authoring contract for a kayak. */
export namespace AutoMovieArchetypeKayak {
  /**
   * Build a sit-inside kayak with an open cockpit and fixed footbraces.
   *
   * The bow points along local `+Z` and the reference waterline is `Y = 0`. The
   * `seat` faces the bow. `leftFoot` is on `+X` and `rightFoot` on `-X`, both
   * tilted inside the cockpit. The dimensions follow the Pungo 120. Wall
   * thickness, seat installation, and brace geometry are staging estimates.
   *
   * @param params Optional scene ID and explicit reference figures, in metres
   *   or kilograms as listed in {@link UNITS}.
   * @param seed Optional seed for the factory. The dimension bands are fixed.
   * @returns The kayak and its authored contacts, or the independent findings.
   */
  export function create(
    params: AutoMovieArchetypeKayak.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeKayak.Affordance,
    AutoMovieArchetypeKayak.Dimension
  > {
    return createKayakArchetype(params, seed);
  }

  /* Fixed dimension sites and the three contact affordance names. */
  /**
   * The affordance ids. The bow points along `+Z`:
   *
   * - `seat`: the cockpit's seat, an unrotated seat frame at its front edge
   *   facing the bow, where the paddler sits.
   * - `leftFoot`, `rightFoot`: the footbrace faces on `+X` and `-X`, 0.53 m ahead
   *   of the middle, each tilted back 70 degrees toward the paddler so its `+Y`
   *   points at the sole, 0.21 m along the toes by 0.105 m across; the
   *   paddler's feet push on them (see `Brace`).
   */
  export type Affordance = "seat" | Brace;

  /** Foot contact faces. `leftFoot` is on local `+X` and `rightFoot` on `-X`. */
  export type Brace = "leftFoot" | "rightFoot";
  /** Overall and cockpit dimensions in metres and bare hull mass in kilograms. */
  export type Dimension =
    | "length"
    | "beam"
    | "depth"
    | "cockpitLength"
    | "cockpitWidth"
    | "mass";
  /** Optional scene ID and values equal to the fixed figures in {@link BANDS}. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene subject ID. Defaults to `kayak`. */
    id?: string;
  }
  /** Units of the fixed hull, cockpit and mass figures. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = KAYAK_UNITS;
  /** Fixed Pungo 120 envelope, cockpit opening and bare hull mass. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    KAYAK_BANDS;
}
