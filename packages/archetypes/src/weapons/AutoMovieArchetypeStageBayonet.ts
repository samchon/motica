import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createStageBayonetArchetype } from "../internal/stage-prop-geometry/createStageBayonetArchetype";
import { galleryStageBayonetParams } from "../internal/stage-prop-geometry/galleryStageBayonetParams";
import { AutoMovieArchetypeLongGun } from "./AutoMovieArchetypeLongGun";

/** Public operations for Auto Movie Archetype Stage Bayonet. */
export namespace AutoMovieArchetypeStageBayonet {
  /**
   * Fit an inert socket bayonet to a separately generated musket's muzzle.
   *
   * The blade runs along `+Y` from its shoulder at the origin to the `tip`. The
   * socket tube lies one crank toward `-Z`, behind the shoulder, with its bore
   * sized from the musket's barrel. Its `socket` frame shares the blade's axes
   * and sits on the tube's axis at its front end, so placing it on the musket's
   * `bayonet` frame slides the tube over the muzzle and hangs the blade below
   * the barrel, parallel to it. The `handle` is the tube a hand closes on to
   * draw or fix the bayonet.
   *
   * @param params A generated musket and an optional bayonet id.
   * @returns The inert display with its model-space contacts, or findings about the model and identity.
   */
  export function create(
    params: AutoMovieArchetypeStageBayonet.IParams,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeStageBayonet.Affordance,
    AutoMovieArchetypeStageBayonet.Dimension
  > {
    return createStageBayonetArchetype(params);
  }

  /**
   * The affordance ids. The blade runs along `+Y` from its shoulder at the
   * origin, the socket tube one crank behind it toward `-Z`:
   *
   * - `socket`: the tube's front end on its axis, an unrotated socket sharing the
   *   blade's axes; placed on the musket's `bayonet` frame, it slides the tube
   *   over the muzzle and hangs the blade below the barrel.
   * - `handle`: the socket tube, its whole `socket` length, a handle a hand
   *   closes on in a power grip to draw or fix the bayonet, with `+X` along the
   *   tube and `+Y` along `+Z`; any turn about it is the same grasp.
   * - `tip`: the blade's point at its `blade` length, an unrotated working
   *   surface whose `+Y` runs out along the blade.
   */
  export type Affordance = "socket" | "handle" | "tip";

  /** The blade length, the socket length and the socket's bore diameter, metres. */
  export type Dimension = "blade" | "socket" | "bore";

  /** The separately generated musket the socket fits and the bayonet's own id. */
  export interface IParams {
    /**
     * An `AutoMovieArchetypeLongGun` musket whose barrel the socket slides
     * over.
     */
    gun: AutoMovieArchetype<
      AutoMovieArchetypeLongGun.Affordance,
      AutoMovieArchetypeLongGun.Dimension
    >;

    /** The bayonet's own id, distinct from the musket's id. */
    id?: string;
  }

  /** The bayonet's estimated proportions, metres. */
  export interface IEstimates {
    /** The blade's length from the shoulder to the tip, metres. */
    blade: number;

    /** The socket tube's length. */
    socket: number;

    /** The offset between the socket's axis and the blade's. */
    crank: number;

    /** The blade's width at the shoulder. */
    width: number;

    /** The socket tube's wall thickness. */
    wall: number;

    /** The clearance between the barrel and the socket's bore. */
    gap: number;
  }

  /**
   * A gallery reference fitted to the default musket.
   *
   * @returns A fresh musket input for standalone bayonet inspection.
   */
  export function REFERENCE(): Readonly<IParams> {
    return galleryStageBayonetParams();
  }
}
