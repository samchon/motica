import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { JUMP_ROPE_BANDS } from "../internal/training-apparatus/JUMP_ROPE_BANDS";
import { JUMP_ROPE_CABLES } from "../internal/training-apparatus/JUMP_ROPE_CABLES";
import { JUMP_ROPE_CORD } from "../internal/training-apparatus/JUMP_ROPE_CORD";
import { JUMP_ROPE_HANDLES } from "../internal/training-apparatus/JUMP_ROPE_HANDLES";
import { JUMP_ROPE_UNITS } from "../internal/training-apparatus/JUMP_ROPE_UNITS";
import { createJumpRopeArchetype } from "../internal/training-apparatus/createJumpRopeArchetype";

/** Constructs the jump rope archetype from its recipe. */
export namespace AutoMovieArchetypeJumpRope {
  /**
   * A skipping rope:two handles joined by a cord, laid straight on the floor.
   *
   * It lies along `X` centred over the origin, a handle at each end and the
   * cord between them. `leftGrip` (at `+X`) and `rightGrip` (at `-X`) are the
   * handles, taken from above, each along `X`; the cord is rigid and straight
   * here, its swing the act's. A `swing` profile cuts a loop of the chosen
   * cord to the specified radial reach and keeps both handle axes fixed as
   * the loop revolves around them.
   *
   * @param params The cable, the handle and any dimension the author fixes.
   * @param seed The seed that draws the cable and the handle when they are not
   *   given and every dimension left free inside its band; absent, the first of
   *   each and the middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeJumpRope.IParams | undefined = undefined,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeJumpRope.Affordance,
    AutoMovieArchetypeJumpRope.Dimension
  > {
    return createJumpRopeArchetype(params, seed);
  }

  /** The cable's diameter, metres: the maker's 3/32 in (see the source). */
  export const CORD: number = JUMP_ROPE_CORD;

  /**
   * The affordance ids:
   *
   * - `leftGrip`, `rightGrip`: the handles at `+X` and `-X`, taken from above.
   */
  export type Affordance = "leftGrip" | "rightGrip" | "ropeTurn" | "cordTop";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`: the cable's, between the handles.
   * - `handleLength`, `gripDiameter`: each handle's.
   * - `mass`: kilograms.
   */
  export type Dimension = "length" | "handleLength" | "gripDiameter" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = JUMP_ROPE_UNITS;

  /** Rogue's cable lengths. */
  export type Cable = "10ft" | "11ft";

  /**
   * Each cable's length, metres, the default first: Rogue's "cable of 120 in,
   * or 10 and 11 ft".
   */
  export const CABLES: Readonly<
    Record<Cable, Readonly<Partial<Record<Dimension, number>>>>
  > = JUMP_ROPE_CABLES;

  /** Rogue's SR-1 handles. */
  export type Handle = "SR-1" | "SR-1S" | "SR-1L";

  /**
   * Each handle's length, metres, the default first: Rogue's "handles of 5.25
   * (SR-1S), 6.75 (SR-1) and 7.5 in (SR-1L)".
   */
  export const HANDLES: Readonly<
    Record<Handle, Readonly<Partial<Record<Dimension, number>>>>
  > = JUMP_ROPE_HANDLES;

  /**
   * The parameters: the cable, the handle, and any free dimension fixed to a
   * value inside its band.
   */
  export interface IParams extends Partial<
    Record<Exclude<Dimension, "length" | "handleLength">, number>
  > {
    /** Rogue's cable; drawn from the seed when absent. */
    cable?: Cable;

    /** Rogue's handle; drawn from the seed when absent. */
    handle?: Handle;

    /** The model's id, unique in a scene; `jumpRope` when absent. */
    id?: string;

    /** Stage both handles on a shared rotating cable axis. */
    swing?: ISwing;
  }

  /** Dimensions of the swept cable's rest arch, metres. */
  export interface ISwing {
    /** Width between the cable outlets. Each handle continues outward. */
    separation: number;
    /** Radial distance from the handle axis to the middle of the cable. */
    reach: number;
  }

  /** The band of each free dimension. */
  export const BANDS: Readonly<
    Record<
      Exclude<Dimension, "length" | "handleLength">,
      IAutoMovieArchetypeBand
    >
  > = JUMP_ROPE_BANDS;
}
