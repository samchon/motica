import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { SWIM_FIN_BANDS } from "../internal/wearable-geometry/SWIM_FIN_BANDS";
import { SWIM_FIN_UNITS } from "../internal/wearable-geometry/SWIM_FIN_UNITS";
import { createSwimFinArchetype } from "../internal/wearable-geometry/createSwimFinArchetype";

/** Constructs the swim fin archetype from its recipe. */
export namespace AutoMovieArchetypeSwimFin {
  /**
   * Build one rubber full-foot swimming fin.
   *
   * The local origin is the pocket's heel, `+Y` points up, and `+Z` points
   * towards the toe and blade. Mount the foot using the `wear` socket at the
   * ankle. The `blade` surface exposes its width across the foot and depth
   * along the foot in metres. Fin-swimming motion uses their product as the
   * area of one blade.
   *
   * @param params Optional subject ID and fixed dimensions.
   * @param seed Draws omitted dimensions within their bands. Omit it to use
   *   0.375 m blade length, 0.20 m blade width, and 0.80 kg mass.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeSwimFin.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSwimFin.Affordance,
    AutoMovieArchetypeSwimFin.Dimension
  > {
    return createSwimFinArchetype(params, seed);
  }

  /* The swim fin's dimensions and socket. */
  /** `wear` mounts the pocket at the ankle. `blade` is the upper blade face. */
  export type Affordance = "wear" | "blade";

  /** Blade length and width in metres and the mass of one fin in kilograms. */
  export type Dimension = "length" | "width" | "mass";

  /** Optional scene ID and fixed values within the fin's dimension bands. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene subject ID. Defaults to `swimFin`. */
    id?: string;
  }

  /** Units used for the blade's two lengths and the mass of one fin. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SWIM_FIN_UNITS;

  /** Staging bands for one fin's blade lengths and mass. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    SWIM_FIN_BANDS;
}
