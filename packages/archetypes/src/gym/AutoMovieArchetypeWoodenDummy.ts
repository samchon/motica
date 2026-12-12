import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { WOODEN_DUMMY_BANDS } from "../internal/training-apparatus/WOODEN_DUMMY_BANDS";
import { WOODEN_DUMMY_MIDDLE_TO_LEG } from "../internal/training-apparatus/WOODEN_DUMMY_MIDDLE_TO_LEG";
import { WOODEN_DUMMY_UNITS } from "../internal/training-apparatus/WOODEN_DUMMY_UNITS";
import { WOODEN_DUMMY_UPPER_TO_MIDDLE } from "../internal/training-apparatus/WOODEN_DUMMY_UPPER_TO_MIDDLE";
import { createWoodenDummyArchetype } from "../internal/training-apparatus/createWoodenDummyArchetype";

/** Constructs the wooden dummy archetype from its recipe. */
export namespace AutoMovieArchetypeWoodenDummy {
  /**
   * A wing chun wooden dummy: an upright trunk with two upper arms, a middle arm
   * below them and one leg angled down to the floor, all toward `+Z`.
   *
   * The origin is on the floor under the trunk's axis, `+Y` up, the arms and the
   * leg reaching toward `+Z`, the side the trainee stands on. Its affordances are
   * the surfaces a strike lands on: `trunk`, the trunk's face between the upper
   * and middle arms; `armLeft` and `armRight`, the upper arms' ends, `armMiddle`
   * the middle arm's, and `leg`, the leg's knee where it bends down. Each faces
   * `+Z` except the leg's, which faces up and forward. The upper arms' height is
   * the trainee's shoulder's, which the listings leave to the stand; its band is
   * provisional.
   *
   * @param params Any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeWoodenDummy.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeWoodenDummy.Affordance,
    AutoMovieArchetypeWoodenDummy.Dimension
  > {
    return createWoodenDummyArchetype(params, seed);
  }

  /**
   * The affordance ids:
   *
   * - `trunk`: the trunk's face between the upper and middle arms, along `+Z`.
   * - `armLeft`, `armRight`: the top of each upper arm near its end.
   * - `armMiddle`: the top of the middle arm near its end.
   * - `leg`: the leg's knee, facing up and forward.
   */
  export type Affordance =
    | "trunk"
    | "armLeft"
    | "armRight"
    | "armMiddle"
    | "leg";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the trunk's.
   * - `diameter`: the trunk's.
   * - `arm`: how far an arm protrudes from the trunk.
   * - `leg`: how far the leg reaches forward of the trunk.
   * - `shoulder`: the upper arms' height above the floor.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "height"
    | "diameter"
    | "arm"
    | "leg"
    | "shoulder"
    | "mass";

  /** The upper arms' height above the middle arm's, metres: 9.5 in. */
  export const UPPER_TO_MIDDLE: number = WOODEN_DUMMY_UPPER_TO_MIDDLE;

  /** The middle arm's height above the leg's, metres: 13 in. */
  export const MIDDLE_TO_LEG: number = WOODEN_DUMMY_MIDDLE_TO_LEG;

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = WOODEN_DUMMY_UNITS;

  /** The parameters: any free dimension fixed to a value inside its band. */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** The model's id, unique in a scene; `woodenDummy` when absent. */
    id?: string;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<Record<Dimension, IAutoMovieArchetypeBand>> =
    WOODEN_DUMMY_BANDS;
}
