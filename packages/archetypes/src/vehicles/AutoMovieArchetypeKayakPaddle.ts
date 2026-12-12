import "@automovie/engine";

import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { KAYAK_PADDLE_BANDS } from "../internal/watercraft-geometry/KAYAK_PADDLE_BANDS";
import { KAYAK_PADDLE_UNITS } from "../internal/watercraft-geometry/KAYAK_PADDLE_UNITS";
import { createKayakPaddleArchetype } from "../internal/watercraft-geometry/createKayakPaddleArchetype";

/** Constructs the kayak paddle archetype from its recipe. */
export namespace AutoMovieArchetypeKayakPaddle {
  /**
   * Build a straight kayak paddle with two non-feathered blades.
   *
   * Local `+X` points toward `leftTip`. Both hand grips sit on the shaft, 0.27
   * m either side of its origin. `leftTip` and `rightTip` move with the chosen
   * overall length.
   *
   * @param params Optional scene ID and fixed values admitted by {@link BANDS}.
   *   Overall length ranges from 2.2 to 2.6 m. Blade size and mass are fixed.
   * @param seed Draws omitted length within its band, or uses 2.4 m when
   *   absent.
   * @returns The kayak paddle and its authored contacts, or the independent findings.
   */
  export function create(
    params: AutoMovieArchetypeKayakPaddle.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeKayakPaddle.Affordance,
    AutoMovieArchetypeKayakPaddle.Dimension
  > {
    return createKayakPaddleArchetype(params, seed);
  }

  /* The shaft dimensions, the two palm sites and the two wet blade edges. */
  /**
   * The affordance ids. The paddle lies along `X`, its shaft's middle at the
   * origin and its left blade toward `+X`:
   *
   * - `leftGrip`, `rightGrip`: the hands' places on the shaft, 0.27 m to `+X` and
   *   `-X`, each a 0.15 m handle held in a power grip round the 29 mm shaft,
   *   its `+Y` up and its `+X` toward the middle; any turn about it is the same
   *   grasp.
   * - `leftTip`, `rightTip`: each blade's outer end at half the paddle's `length`
   *   from the middle, a surface whose `+Y` points away from the shaft along
   *   the paddle, two thirds of the `bladeWidth` across, where the blade enters
   *   the water first.
   */
  export type Affordance = "leftGrip" | "rightGrip" | "leftTip" | "rightTip";
  /** Overall length and blade dimensions in metres, mass in kilograms. */
  export type Dimension = "length" | "bladeLength" | "bladeWidth" | "mass";
  /** Optional scene ID and fixed values within each dimension's band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Scene subject ID. Defaults to `kayakPaddle`. */
    id?: string;
  }
  /** Units for the adjustable overall length, fixed blade size and mass. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = KAYAK_PADDLE_UNITS;
  /** Adjustable straight-shaft length and fixed reference blade size and mass. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    KAYAK_PADDLE_BANDS;
}
