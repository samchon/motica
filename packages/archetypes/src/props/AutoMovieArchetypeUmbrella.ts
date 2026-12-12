import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { UMBRELLA_BANDS } from "../internal/handheld-accessories/UMBRELLA_BANDS";
import { UMBRELLA_CANOPY } from "../internal/handheld-accessories/UMBRELLA_CANOPY";
import { UMBRELLA_HANDLE } from "../internal/handheld-accessories/UMBRELLA_HANDLE";
import { UMBRELLA_MODELS } from "../internal/handheld-accessories/UMBRELLA_MODELS";
import { UMBRELLA_SHAFT } from "../internal/handheld-accessories/UMBRELLA_SHAFT";
import { UMBRELLA_UNITS } from "../internal/handheld-accessories/UMBRELLA_UNITS";
import { createUmbrellaArchetype } from "../internal/handheld-accessories/createUmbrellaArchetype";
import { AutoMovieArchetypeUmbrellaRunner } from "./AutoMovieArchetypeUmbrellaRunner";

/** Constructs the umbrella archetype from its recipe. */
export namespace AutoMovieArchetypeUmbrella {
  /**
   * A stick umbrella, open over the head or closed and carried.
   *
   * It stands along `+Y` from the bottom of its handle at the origin to the
   * ferrule's tip at its closed length. `grip` is the straight handle a hand
   * closes round, taken from `-Z`. Open, its canopy is a disc of the open
   * diameter whose top is the shaft's top, and `canopy` is the canopy's top,
   * facing up, where the rain falls; closed, it is the shaft and the handle
   * with its ribs furled along the shaft, and declares no canopy: its `runner`
   * slides up the shaft and swings the ribs out through their stretchers
   * (`AutoMovieArchetypeUmbrellaRunner`), so an act opens it. A folding
   * umbrella is not made: no maker read gives its shaft's open length.
   *
   * @param params Whether it is open, its model, and any dimension the author
   *   fixes.
   * @param seed The seed that picks the model when none is given and draws
   *   every dimension left free inside its band; absent, the first model and
   *   the middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeUmbrella.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeUmbrella.Affordance,
    AutoMovieArchetypeUmbrella.Dimension
  > {
    return createUmbrellaArchetype(params, seed);
  }

  /**
   * The shaft's radius, metres: a construction estimate that no act reads and
   * no band declares.
   */
  export const SHAFT: number = UMBRELLA_SHAFT;

  /**
   * The handle's length, metres: the 120 mm CCOHS recommends for a tool handle
   * (https://www.ccohs.ca/oshanswers/ergonomics/handtools/tooldesign.html).
   */
  export const HANDLE: number = UMBRELLA_HANDLE;

  /**
   * The canopy's thickness as drawn, metres: a construction estimate that no
   * act reads and no band declares.
   */
  export const CANOPY: number = UMBRELLA_CANOPY;

  /**
   * The affordance ids:
   *
   * - `grip`: the handle, taken from `-Z`.
   * - `canopy`: an open canopy's top, facing up.
   * - `runner`: a closed umbrella's runner, sliding up the shaft to open it.
   * - `rib<n>`: each rib's hinge at the top notch, following the runner.
   */
  export type Affordance =
    | "grip"
    | "canopy"
    | AutoMovieArchetypeUmbrellaRunner.Affordance;

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: closed, handle to ferrule.
   * - `canopy`: the open canopy's diameter.
   * - `gripDiameter`: the handle's.
   * - `mass`: kilograms.
   */
  export type Dimension = "length" | "canopy" | "gripDiameter" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = UMBRELLA_UNITS;

  /**
   * The parameters: whether it is open, and any free dimension fixed to a value
   * inside its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Whether the canopy is open; closed when absent. */
    open?: boolean;

    /** BLUNT's model; drawn from the seed when absent. */
    model?: Model;

    /** The model's id, unique in a scene; `umbrella` when absent. */
    id?: string;
  }

  /** A model's read figures, by dimension. */
  export type Figures = Readonly<Partial<Record<Dimension, number>>>;

  /**
   * BLUNT's stick umbrellas read:
   *
   * - `classic`: the Classic, 84 cm long with a 120 cm canopy, 660 g; the
   *   default.
   * - `exec`: the Exec, 95.5 cm long with a 138 cm canopy, 910 g.
   */
  export type Model = "classic" | "exec";

  /**
   * Each model whole, the default first: closed length, open canopy and mass,
   * the Classic's 84 cm, 120 cm and 660 g and the Exec's 95.5 cm, 138 cm and
   * 910 g (BLUNT model comparison,
   * https://bluntumbrellas.com/pages/compare-model).
   */
  export const MODELS: Readonly<Record<Model, Figures>> = UMBRELLA_MODELS;

  /** The band of each free dimension the models do not read. */
  export const BANDS: Readonly<
    Partial<Record<Dimension, IAutoMovieArchetypeBand>>
  > = UMBRELLA_BANDS;
}
