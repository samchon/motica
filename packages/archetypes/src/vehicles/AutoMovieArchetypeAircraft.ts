import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { AIRCRAFT_BANDS } from "../internal/aircraft-geometry/AIRCRAFT_BANDS";
import { AIRCRAFT_UNITS } from "../internal/aircraft-geometry/AIRCRAFT_UNITS";
import { createAircraft } from "../internal/aircraft-geometry/createAircraft";

/** Constructs a high-wing light aircraft that the fixed-wing laws fly. */
export namespace AutoMovieArchetypeAircraft {
  /**
   * A Cessna 172S-class high-wing single-engine aircraft standing on its
   * tricycle gear, `+Y` up and its nose toward `+Z`, as
   * `AutoMovieMotionAircraft` reads a rig. The origin is on the ground midway
   * between the main wheels, under their axle, so a takeoff's rotation pivots
   * the body on its main wheels.
   *
   * The length, span and height are the type's; the propeller's diameter and
   * ground clearance, the wheelbase and the wing's area are its POH's. The
   * cowling, cabin and tailcone are three convex cells; the wing is one box
   * across the cabin's roof with a strut under each half; the tailplane and
   * fin stand on the tailcone. The two-bladed propeller and its spinner turn
   * on the `propeller` crank; every other part rides the model's root.
   *
   * @param params The model id and any fixed dimensions.
   * @param seed A number that draws the mass. With no seed, the mass takes
   *   the middle of its band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeAircraft.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeAircraft.Affordance,
    AutoMovieArchetypeAircraft.Dimension
  > {
    return createAircraft(params ?? {}, seed);
  }

  /**
   * The propeller's crank at its hub, its `+Y` along the body's `+Z`, turning
   * continuously; its parts are the spinner and both blades.
   */
  export type Affordance = "propeller";

  /**
   * Spinner to tail, wingtip to wingtip and ground to the fin's top, metres,
   * and the mass, kilograms.
   */
  export type Dimension = "length" | "span" | "height" | "mass";

  /** The model id and any fixed dimensions. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The scene model id, which defaults to aircraft. */
    id?: string;
  }

  /** Units of the dimensions. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = AIRCRAFT_UNITS;

  /** The Cessna 172S's dimensions and mass band, with their sources. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    AIRCRAFT_BANDS;
}
