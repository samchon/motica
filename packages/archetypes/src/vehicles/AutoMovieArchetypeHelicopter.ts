import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { HELICOPTER_BANDS } from "../internal/helicopter-geometry/HELICOPTER_BANDS";
import { HELICOPTER_UNITS } from "../internal/helicopter-geometry/HELICOPTER_UNITS";
import { createHelicopter } from "../internal/helicopter-geometry/createHelicopter";

/** Constructs a light helicopter that the rotorcraft laws fly. */
export namespace AutoMovieArchetypeHelicopter {
  /**
   * A Robinson R44 II-class light helicopter standing on its skids, `+Y` up
   * along its mast and its nose toward `+Z`, as `AutoMovieMotionRotorcraft`
   * reads a rig. The origin is on the ground under the mast.
   *
   * The length, hull width, height and both rotors' diameters are the type's
   * certificate data. The cabin and tailboom are convex cells; the mast rises
   * from the roof to the main rotor's hub at the top of the height. The main
   * rotor's two blades and hub turn about `+Y` on the `mainRotor` crank, the
   * link `AutoMovieMotionRotorcraft.autorotate` takes as its `rotor`; the tail
   * rotor's two blades turn about `+X` on the `tailRotor` crank on the boom's
   * left. Every other part rides the model's root.
   *
   * @param params The model id and any fixed dimensions.
   * @param seed A number that draws the mass. With no seed, the mass takes
   *   the middle of its band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeHelicopter.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeHelicopter.Affordance,
    AutoMovieArchetypeHelicopter.Dimension
  > {
    return createHelicopter(params ?? {}, seed);
  }

  /**
   * The rotors' cranks, each turning continuously:
   *
   * - `mainRotor`: at the main rotor's hub, its `+Y` the body's, carrying the
   *   hub and both blades.
   * - `tailRotor`: at the tail rotor's hub, its `+Y` the body's `+X`,
   *   carrying both blades.
   */
  export type Affordance = "mainRotor" | "tailRotor";

  /**
   * Metres: the main rotor's tip ahead to the tail rotor's tip behind, the
   * hull's width, the ground to the hub's top and both rotors' diameters; the
   * mass, kilograms.
   */
  export type Dimension = "length" | "width" | "height" | "rotor" | "tailRotor" | "mass";

  /** The model id and any fixed dimensions. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The scene model id, which defaults to helicopter. */
    id?: string;
  }

  /** Units of the dimensions. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = HELICOPTER_UNITS;

  /** The R44 II's dimensions and mass band, with their sources. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    HELICOPTER_BANDS;
}
