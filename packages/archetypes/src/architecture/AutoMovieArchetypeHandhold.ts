import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { HANDHOLD_BANDS } from "../internal/building-access/HANDHOLD_BANDS";
import { HANDHOLD_STRAPS } from "../internal/building-access/HANDHOLD_STRAPS";
import { HANDHOLD_UNITS } from "../internal/building-access/HANDHOLD_UNITS";
import { createHandholdArchetype } from "../internal/building-access/createHandholdArchetype";

/** Constructs the handhold archetype from its recipe. */
export namespace AutoMovieArchetypeHandhold {
  /**
   * The kinds of handhold:
   *
   * - `pole`: an upright pole from the floor to the overhead rail.
   * - `strap`: a strap loop hanging from the overhead rail.
   */
  export type Kind = "pole" | "strap";

  /**
   * The affordance ids:
   *
   * - `pole`: an upright pole, a bar along `+Y`.
   * - `rail`: the overhead rail a strap hangs from, a bar along `X`.
   * - `strap`: the strap's loop foot, a handle hooked by the fingers.
   */
  export type Affordance = "pole" | "rail" | "strap";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `height`: the pole's top, or the overhead rail's height, above the floor.
   * - `diameter`: the pole's or the rail's section.
   * - `length`: a strap's from the rail to its loop's foot, its model's.
   * - `mass`: kilograms; a strap's is its model's, the strap's alone, the rail
   *   being the vehicle's.
   */
  export type Dimension = "height" | "diameter" | "length" | "mass";

  /**
   * The straps read: HAPPICH's 625 and 673 mm straps, each with its three
   * clamping pieces' masses.
   */
  export type Strap =
    | "625 mm, 100 g"
    | "625 mm, 125 g"
    | "625 mm, 150 g"
    | "673 mm, 110 g"
    | "673 mm, 135 g"
    | "673 mm, 160 g";

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export interface IParams extends Partial<
    Record<Exclude<Dimension, "length">, number>
  > {
    /** Which handhold. */
    kind: Kind;

    /** A strap's model; drawn from the seed when absent. A pole has none. */
    strap?: Strap;

    /** The model's id, unique in a scene; `handhold` when absent. */
    id?: string;
  }

  /**
   * A handhold a standing passenger holds in a bus or a train: an upright pole,
   * or a strap hanging from the overhead rail.
   *
   * The pole stands on the floor at the origin up to the overhead rail's
   * height; its `pole` contact is the whole pole, an upright bar. A strap hangs
   * from a short run of the overhead rail along `X` above the origin, its
   * loop's foot the strap's length below the rail; its `rail` contact is the
   * overhead rail, a bar, and `strap` the loop's foot, a handle. Standing on
   * the moving floor is not modelled, so the hold is built for static use.
   *
   * @param params The kind, a strap's model and any dimension the author fixes.
   * @param seed The seed that draws a strap's model when it is not given and
   *   every dimension left free inside its band; absent, the first strap and
   *   the middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeHandhold.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeHandhold.Affordance,
    AutoMovieArchetypeHandhold.Dimension
  > {
    return createHandholdArchetype(params, seed);
  }

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["pole", "strap"];

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = HANDHOLD_UNITS;

  /**
   * Each kind's straps, metres and kilograms, the default first; a pole has one
   * read model. Each strap read, metres and kilograms, its length and its mass
   * with one of its clamping pieces: HAPPICH Halteschlaufen / Straps catalogue
   * (02/2018): straps 625 mm long for mounting without a rotary catch lock (p.
   * 76) and 673 mm with one (p. 78), each +/-4 mm, weighing 100, 125 or 150 g
   * and 110, 135 or 160 g by clamping piece, the loop 200 mm
   * (https://www.hug-technik.com/media/e0/f3/9f/1688027593/2.8.4._Halteschlaufen.pdf).
   */
  export const STRAPS: Readonly<
    Partial<
      Record<
        Kind,
        Readonly<
          Partial<Record<Strap, Readonly<Partial<Record<Dimension, number>>>>>
        >
      >
    >
  > = HANDHOLD_STRAPS;

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = HANDHOLD_BANDS;
}
