import type { IAutoMovieArchetypeError, IAutoMovieResult, IAutoMovieRigidTransform, IAutoMovieTransform } from "@automovie/interface";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeRide } from "../core/AutoMovieArchetypeRide";
import { prepareDriverTowedCartDriverArchetype } from "../internal/wheeled-carriages/prepareDriverTowedCartDriverArchetype";
import type { AutoMovieArchetypeCart } from "./AutoMovieArchetypeCart";

/** Public operations for Auto Movie Archetype Towed Cart Driver. */
export namespace AutoMovieArchetypeTowedCartDriver {
  /** A contact may cease to exist at any key of an authored tow. */
  export type Point = (
    t: number,
    state: Readonly<Record<string, number>>,
  ) => IAutoMovieResult<IAutoMovieTransform, IAutoMovieArchetypeError, IAutoMovieTransform | null>;

  /** The cart's motion and independently requested driver contact readers. */
  export interface IPrepared {
    /** The cart's rigid world placement. */
    readonly motion: (t: number) => IAutoMovieRigidTransform;

    /** Admit one named contact before returning its world-frame reader. */
    point(id: string): AutoMovieArchetype.IAdmission<Point>;
  }

  /**
   * Bind a towed cart's driver to its placement, footboard, seat and driving
   * lines. The nominal hand stations project to the live final segments between
   * the horse's terrets and the cart's material ends. Each palm uses the current
   * line tangent, so steering does not pull the hand off the rein.
   *
   * A seat or footboard can be used on an unlined tow. A requested hand
   * contact needs its corresponding driving line. Its reader reports a lost
   * coupling or a collapsed segment at the affected film second.
   */
  export function prepareDriver(
    cart: AutoMovieArchetype<
      AutoMovieArchetypeCart.Affordance,
      AutoMovieArchetypeCart.Dimension
    >,
    ride: AutoMovieArchetypeRide.ITowedRide<
      AutoMovieArchetypeCart.Affordance,
      AutoMovieArchetypeCart.Dimension
    >,
  ): IPrepared {
    return prepareDriverTowedCartDriverArchetype(cart, ride);
  }
}
