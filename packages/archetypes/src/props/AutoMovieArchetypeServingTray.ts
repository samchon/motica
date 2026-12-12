import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { createServingTrayArchetype } from "../internal/tableware-geometry/createServingTrayArchetype";
import { type AutoMovieArchetypeTray } from "./AutoMovieArchetypeTray";

/** Public operations for Auto Movie Archetype Serving Tray. */
export namespace AutoMovieArchetypeServingTray {
  /**
   * A low serving tray with a real floor and side grips at its short ends, a
   * flat-hand hold under its centre and a glass socket on its floor.
   *
   * @param params The optional identifier, the admitted settings and any fixed
   *   dimensions in the inherited units.
   * @param seed Draws remaining dimensions and any model choice. Omit it for
   *   the first model and band midpoints.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeServingTray.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeServingTray.Affordance,
    AutoMovieArchetypeServingTray.Dimension
  > {
    return createServingTrayArchetype(params, seed);
  }

  /**
   * IKEA's serving trays read, each fixing its outside size:
   *
   * - `smorling`: SMÖRLING, 0.36 by 0.2 m and 3 cm tall; the default.
   * - `grilltider`: GRILLTIDER, 0.4 by 0.3 m and 2 cm tall.
   * - `smula`: SMULA, 0.52 by 0.35 m and 3 cm tall.
   */
  export type Model = "smorling" | "grilltider" | "smula";

  /**
   * The dimensions this producer draws or derives, in metres unless the draw
   * records kilograms.
   */
  export type Dimension = "depth" | "height" | "mass" | "width";

  /**
   * The affordance ids. The tray lies flat on its floor's underside at the
   * origin, its width along `X`:
   *
   * - `inside`: the floor's top inside the walls, an unrotated surface frame at
   *   its centre with `+Y` up, the inside width by the inside depth, where
   *   glasses and dishes stand.
   * - `leftHandle`, `rightHandle`: the end walls on `+X` and `-X` at half their
   *   height, handles the fingers hook over in a hook grip across the wall's
   *   thickness, half the tray's depth long. Each frame's `+Y` points out from
   *   the tray and its `+X` along `+Z`; the grasp exists at one turn only.
   * - `palm`: the underside of the floor's centre, where a waiter's flat hand
   *   carries the tray with the fingers spread forward, a handle with `+Y` down
   *   and `+X` along `+Z`.
   * - `rest`: the floor's centre on top, an unrotated socket where a glass
   *   stands.
   */
  export type Affordance =
    | "inside"
    | "leftHandle"
    | "rightHandle"
    | "palm"
    | "rest";

  /** The admitted settings and optional model ID. */
  export interface IParams extends Pick<
    AutoMovieArchetypeTray.IParams,
    "id" | "mass"
  > {
    /** The recorded serving tray model. The seed selects it when omitted. */
    model?: Model;
  }
}
