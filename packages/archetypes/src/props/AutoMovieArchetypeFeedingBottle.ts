import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { FEEDING_BOTTLE_BANDS } from "../internal/container-geometry/FEEDING_BOTTLE_BANDS";
import { FEEDING_BOTTLE_UNITS } from "../internal/container-geometry/FEEDING_BOTTLE_UNITS";
import { createFeedingBottleArchetype } from "../internal/container-geometry/createFeedingBottleArchetype";

/** Constructs the feeding bottle archetype from its recipe. */
export namespace AutoMovieArchetypeFeedingBottle {
  /**
   * A feeding bottle with a teat. Its origin is the base's centre, `+Y` up the
   * bottle to the teat. `grip` is the barrel a hand holds; `teat` the teat's
   * tip, facing `+Y`, which goes to an infant's mouth.
   *
   * @param params Scene identity and dimensions within their bands.
   * @param seed Draws free dimensions within their bands.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeFeedingBottle.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeFeedingBottle.Affordance,
    AutoMovieArchetypeFeedingBottle.Dimension
  > {
    return createFeedingBottleArchetype(params, seed);
  }

  /* The feeding bottle's dimensions and contacts. */
  /**
   * The affordance ids. The bottle stands on its base's centre with the teat up
   * `+Y`:
   *
   * - `grip`: the barrel, the bottle's `height` less 3 cm, a handle one hand
   *   holds in a power grip round its 6 cm. Its frame sits on the axis halfway
   *   up the barrel, with `+X` up the bottle and `+Y` toward `-Z`; any turn
   *   about it is the same grasp.
   * - `teat`: the teat's tip at the bottle's `height`, an unrotated socket with
   *   `+Y` up that goes to an infant's mouth.
   */
  export type Affordance = "grip" | "teat";

  /** The height to the teat's tip, and the mass. */
  export type Dimension = "height" | "mass";

  /** Scene identity and fixed dimensions. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene subject id. */
    id?: string;
  }

  /** Units of each dimension. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = FEEDING_BOTTLE_UNITS;

  /** Staged bands. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    FEEDING_BOTTLE_BANDS;
}
