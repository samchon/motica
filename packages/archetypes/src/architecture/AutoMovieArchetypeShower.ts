import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createShowerArchetype } from "../internal/mounted-fixtures/createShowerArchetype";

/** Public operations for Auto Movie Archetype Shower. */
export namespace AutoMovieArchetypeShower {
  /**
   * A front-entry transfer shower with a threshold, floor, wall seat and
   * opposite valve.
   *
   * The threshold, tray and seat retain their original support and the valve
   * retains its location on the opposite wall. The fixture is centred on X,
   * with its back at Z = 0 and its front towards +Z.
   *
   * @param params The scene identifier and any dimensions to fix inside their
   *   bands.
   * @param seed Resolves unspecified values.
   * @returns The admitted fixture or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeShower.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeShower.Affordance,
    AutoMovieArchetypeShower.Dimension
  > {
    return createShowerArchetype(params, seed);
  }

  /**
   * The affordance ids. The stall's back wall stands at `Z = 0`, and its open
   * front faces `+Z`:
   *
   * - `tray`: the stall's floor at the `threshold` height, an unrotated surface
   *   frame at its middle, the `interior` square, where the bather stands.
   * - `threshold`: the tray's front edge at the entry, a ledge the interior's
   *   width long with `+Y` up and `+X` along it, stepped over on the way in.
   * - `entry`: the opening across the front from the tray's edge to the walls'
   *   top, an aperture the interior's width wide and the walls' height above
   *   the tray tall. Its `+Y` points up and its `+Z` into the stall.
   * - `seat`: the folding seat on the `+X` wall at the `seat` height, running
   *   from the back wall to 75 mm short of the entry, `seatDepth` deep; it
   *   faces `-X`, its front edge at its frame, which sits at the seat's middle
   *   with `+Y` up.
   * - `control`: the valve on the `-X` wall across from the seat's middle, at the
   *   `control` height, a knob a hand grips in a power grip, its `+Y` out of
   *   the wall along `+X`. It turns 150 degrees from closed to full hot, a
   *   pressure-balance valve's turn (Newport Brass NWP-1-684).
   */
  export type Affordance = "control" | "entry" | "seat" | "threshold" | "tray";

  /** The dimensions the author may fix inside the producer's bands. */
  export type Dimension =
    | "control"
    | "interior"
    | "mass"
    | "seat"
    | "seatDepth"
    | "threshold"
    | "wallHeight";

  /** The numeric overrides and optional scene identifier. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** A unique scene identifier, defaulting to the saved family name. */
    id?: string;
  }
}
