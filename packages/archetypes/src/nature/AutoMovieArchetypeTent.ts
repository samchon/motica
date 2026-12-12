import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { TENT_BANDS } from "../internal/outdoor-structures/TENT_BANDS";
import { TENT_SLAB } from "../internal/outdoor-structures/TENT_SLAB";
import { TENT_UNITS } from "../internal/outdoor-structures/TENT_UNITS";
import { createTentArchetype } from "../internal/outdoor-structures/createTentArchetype";

/** Constructs the tent archetype from its recipe. */
export namespace AutoMovieArchetypeTent {
  /**
   * A relief family tent: UNHCR's eco-design family tent, a ridge tent with a
   * vestibule at each end. Not a backpacking or camping tent, whose doors no
   * maker read gives.
   *
   * It stands on the ground at the origin, its ridge along `Z`, `+Y` up: its
   * side walls a box as wide and as long as the frame, as high as a side wall;
   * its roof two slabs from the walls' tops up to the ridge at the centre
   * height; a vestibule at each end of the frame's end width, as high as the
   * outer door, reaching out to the centre base length. The slabs' thickness is
   * a construction detail no act reads. `frontDoor` and `backDoor` are the
   * outer doors at the vestibules' ends, `+Z` and `-Z`; `frontInnerDoor` and
   * `backInnerDoor` the inner doors at the frame's ends, each an aperture at
   * its read width and height. Its mass is the specification's packed weight.
   * It stands pegged on soil, which no measured pair covers, so it carries no
   * friction.
   *
   * @param params The kind and any dimension the author fixes.
   * @param seed Draws within each free dimension's band. Omit for midpoints.
   * @returns The admitted model or independent authored input findings.
   */
  export function create(
    params: AutoMovieArchetypeTent.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeTent.Affordance,
    AutoMovieArchetypeTent.Dimension
  > {
    return createTentArchetype(params, seed);
  }

  /** The kinds: `reliefFamily`, UNHCR's relief family tent. */
  export type Kind = "reliefFamily";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["reliefFamily"];

  /**
   * A roof slab's thickness as a share of the frame's width: a construction
   * detail no act reads.
   */
  export const SLAB: number = TENT_SLAB;

  /**
   * The affordance ids:
   *
   * - `frontDoor`, `backDoor`: the outer doors at the vestibules' ends, `+Z` and
   *   `-Z`.
   * - `frontInnerDoor`, `backInnerDoor`: the inner doors at the frame's ends.
   */
  export type Affordance =
    | "frontDoor"
    | "backDoor"
    | "frontInnerDoor"
    | "backInnerDoor";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `width`: the frame across, along `X`.
   * - `ridge`: the frame's ridge length, along `Z`.
   * - `centre`: the ridge's height.
   * - `wall`: a side wall's height.
   * - `base`: the centre base length, vestibules included.
   * - `endWidth`: a vestibule's width.
   * - `door`, `doorWidth`: an outer door's height and width.
   * - `innerWidth`, `innerHeight`: an inner door's width and height.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "width"
    | "ridge"
    | "centre"
    | "wall"
    | "base"
    | "endWidth"
    | "door"
    | "doorWidth"
    | "innerWidth"
    | "innerHeight"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = TENT_UNITS;

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<Record<Dimension, number>> {
    /** Which tent. */
    kind: Kind;

    /** The model's id, unique in a scene; `tent` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Record<Dimension, IAutoMovieArchetypeBand>>>
  > = TENT_BANDS;
}
