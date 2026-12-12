import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { SWITCH_BANDS } from "../internal/mounted-fixtures/SWITCH_BANDS";
import { SWITCH_UNITS } from "../internal/mounted-fixtures/SWITCH_UNITS";
import { createSwitchArchetype } from "../internal/mounted-fixtures/createSwitchArchetype";

/** Constructs the switch archetype from its recipe. */
export namespace AutoMovieArchetypeSwitch {
  /**
   * A wall control pressed with a finger: a rocker light switch or a round call
   * button.
   *
   * The control sits on a wall plate in the `XY` plane, facing `+Z`, at its
   * mounting height above the origin on the floor. Its moving face is a part on
   * the `press` button, so pressing it sinks it into the plate.
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeSwitch.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSwitch.Affordance,
    AutoMovieArchetypeSwitch.Dimension
  > {
    return createSwitchArchetype(params, seed);
  }

  /**
   * The kinds of wall control:
   *
   * - `rocker`: a rocker light switch.
   * - `button`: a round call button.
   */
  export type Kind = "rocker" | "button";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["rocker", "button"];

  /** The affordance id: `press`, the face a finger presses into the wall. */
  export type Affordance = "press";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the control's centre above the floor.
   * - `size`: a rocker's height, or a button's diameter.
   * - `width`: a rocker's width; a button's diameter.
   * - `travel`: how far the face is pressed in.
   * - `mass`: kilograms.
   */
  export type Dimension = "height" | "size" | "width" | "travel" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SWITCH_UNITS;

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which control. */
    kind: Kind;

    /** The model's id, unique in a scene; `switch` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = SWITCH_BANDS;
}
