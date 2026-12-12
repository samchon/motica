import type { IAutoMovieVehicleHull } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { DOUBLE_SCULL_BANDS } from "../internal/watercraft-geometry/DOUBLE_SCULL_BANDS";
import { DOUBLE_SCULL_UNITS } from "../internal/watercraft-geometry/DOUBLE_SCULL_UNITS";
import { createDoubleScullArchetype } from "../internal/watercraft-geometry/createDoubleScullArchetype";
import { vehicleDoubleScullArchetype } from "../internal/watercraft-geometry/vehicleDoubleScullArchetype";

/** Constructs the double scull archetype from its recipe. */
export namespace AutoMovieArchetypeDoubleScull {
  /**
   * Build a two-station racing shell with four articulated sculls.
   *
   * The bow points along local `+Z` and the reference waterline is `Y = 0`. The
   * rowers face aft. Each seat slides towards the bow from its catch position.
   * Separate sweep and dip joints carry the corresponding oar's handle and
   * blade tip. The locks stand at a sculling shell's height of work above the
   * seat, the left 15 mm above the right, so the left handle crosses over the
   * right.
   *
   * Hull and oar dimensions use catalogue figures. The cockpit, rail, blade
   * thickness and intervening hull sections are staging estimates.
   *
   * @param params Optional scene ID and fixed values in metres or kilograms.
   * @param seed Optional seed for the factory. The dimension bands are fixed.
   * @returns The hull and its two articulated stations, or all invalid
   *   overrides of the fixed figures.
   */
  export function create(
    params: AutoMovieArchetypeDoubleScull.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeDoubleScull.Affordance,
    AutoMovieArchetypeDoubleScull.Dimension
  > {
    return createDoubleScullArchetype(params, seed);
  }

  /* Fixed reference hull measurements and station contact ids. */
  /** Station prefix. `bow` is forward and `stroke` is aft. */
  export type Station = "bow" | "stroke";
  /** Side suffix from the aft-facing rower's point of view. */
  export type Side = "Left" | "Right";
  /**
   * The affordance ids, each prefixed by its `Station` (`bow` or `stroke`) and,
   * for the oars and feet, its `Side` (`Left` or `Right` from the aft-facing
   * rower's point of view). The bow points along `+Z`:
   *
   * - `bowSlide`, `strokeSlide`: each seat's slide on its rails, a slider whose
   *   travel moves the seat up to 0.48 m along `+Z`, toward the bow, from its
   *   catch position.
   * - `bowSeat`, `strokeSeat`: each sliding seat, facing aft, riding its slide.
   * - `bowLeftFoot` and the like: each footplate's surface, tilted back toward
   *   the rower, where one foot pushes.
   * - `bowLeftSweep` and the like: each oar's sweep about its lock's upright, a
   *   wheel turning up to 60 degrees to either side.
   * - `bowLeftDip` and the like: each oar's dip about a level axis at the lock,
   *   up to 15 degrees one way and 20 the other, riding its sweep; it carries
   *   the oar's grip, shaft and blade.
   * - `bowLeftHandle` and the like: each oar's handle, a handle one hand holds in
   *   a power grip round its 34 mm, riding its dip; any turn about it is the
   *   same grasp.
   * - `bowLeftBladeTip` and the like: each blade's outer end, a surface 0.22 m
   *   deep whose `+Y` points out along the oar, riding its dip.
   */
  export type Affordance =
    | `${Station}${"Seat" | "Slide"}`
    | `${Station}${Side}${"Foot" | "Handle" | "Sweep" | "Dip" | "BladeTip"}`;
  /** Overall length, beam, and oar length in metres, complete mass in kilograms. */
  export type Dimension = "length" | "beam" | "oarLength" | "mass";
  /** Optional scene ID and values equal to the figures in {@link BANDS}. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene subject ID. Defaults to `doubleScull`. */
    id?: string;
  }

  /** Authored distances and seat timing on the shell's stroke. */
  export interface IRowing {
    /** Metres travelled per stroke. */
    stroke: number;
    /**
     * Positive clearance below the lower tip of the recovered blade, in metres.
     *
     * @exclusiveMinimum 0
     */
    bladeClearance: number;
    /**
     * Leg-drive completion as a fraction of the drive, in (0, 1].
     *
     * @exclusiveMinimum 0
     * @maximum 1
     */
    driveEnd: number;
    /**
     * Start of forward seat travel as a fraction of recovery, in [0, 1).
     *
     * @minimum 0
     * @exclusiveMaximum 1
     */
    recoveryStart: number;
  }

  /**
   * The stock rig's hull, four sculls and two seats for `AutoMovieMotionVehicle.drive`.
   * The dip angles place the blade's upper root edge at working depth and its
   * lower tip edge at water level and then at the authored clearance.
   * @param hull The model from {@link create}.
   * @param params The authored stroke and seat timing.
   * @returns The vehicle sheet in the model's frame with level reference water at `Y = 0`.
   * The failure reports these input findings. When the requested clearance is outside the stock dip travel or a distance is invalid.
   */
  export function vehicle(
    hull: AutoMovieArchetype<Affordance, Dimension>,
    params: IRowing,
  ): AutoMovieArchetype.IAdmission<IAutoMovieVehicleHull<Affordance>> {
    return vehicleDoubleScullArchetype(hull, params);
  }
  /** Units of the fixed reference dimensions. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = DOUBLE_SCULL_UNITS;
  /** Fixed hull and oar dimensions and the mass including four sculls. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    DOUBLE_SCULL_BANDS;
}
