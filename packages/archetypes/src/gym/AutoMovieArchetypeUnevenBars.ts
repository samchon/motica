import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { UNEVEN_BARS_BANDS } from "../internal/suspended-apparatus/UNEVEN_BARS_BANDS";
import { UNEVEN_BARS_UNITS } from "../internal/suspended-apparatus/UNEVEN_BARS_UNITS";
import { createUnevenBarsArchetype } from "../internal/suspended-apparatus/createUnevenBarsArchetype";

/** Constructs the uneven bars archetype from its recipe. */
export namespace AutoMovieArchetypeUnevenBars {
  /**
   * Competition uneven bars at the chosen inner diagonal distance. The bars run
   * along X, with the higher bar toward +Z and the origin on the floor between
   * them. `lowBar` and `highBar` mark the centres of their respective grip
   * axes.
   *
   * @param params Fixed dimensions inside the admitted bands and its model id.
   * @param seed Draws unspecified dimensions inside their bands; absent selects
   *   midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeUnevenBars.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeUnevenBars.Affordance,
    AutoMovieArchetypeUnevenBars.Dimension
  > {
    return createUnevenBarsArchetype(params, seed);
  }

  /* The competition uneven bars dimensions and named grips. */
  /**
   * The affordance ids:
   *
   * - `lowBar`: the low rail, on `-Z`, its top at `lowHeight`.
   * - `highBar`: the high rail, on `+Z`, its top at `highHeight`.
   *
   * Each is a bar the hands grip anywhere along its whole `length`, the rail's
   * diameter (`diameter`) across the grip, and any turn about it is the same
   * grasp. Each frame is unrotated at the rail's middle on its axis, so `+X`
   * runs along the rail and `+Y` up.
   */
  export type Affordance = "lowBar" | "highBar";

  /**
   * Rail dimensions, upper edge heights, the inner diagonal separation, and
   * model mass.
   */
  export type Dimension =
    | "length"
    | "diameter"
    | "lowHeight"
    | "highHeight"
    | "diagonal"
    | "mass";

  /** Fixed dimension overrides and the scene model id. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Model id, defaulting to the producer id. */
    id?: string;
  }

  /** Metres for geometry and kilograms for model mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = UNEVEN_BARS_UNITS;

  /** The standard-height competition setup and a provisional model mass. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    UNEVEN_BARS_BANDS;
}
