import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import type { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { MIRROR_BANDS } from "../internal/mounted-fixtures/MIRROR_BANDS";
import { MIRROR_SIZES } from "../internal/mounted-fixtures/MIRROR_SIZES";
import { MIRROR_UNITS } from "../internal/mounted-fixtures/MIRROR_UNITS";
import { createMirrorArchetype } from "../internal/mounted-fixtures/createMirrorArchetype";

/** Constructs the mirror archetype from its recipe. */
export namespace AutoMovieArchetypeMirror {
  /**
   * A mirror: a framed mirror on a wall, or a standing (cheval) mirror on the
   * floor.
   *
   * A wall mirror is one of Bobrick's standard sizes, given or drawn from the
   * seed; it hangs in the `XY` plane with the wall at `z = 0` behind it and its
   * face toward `+Z`, the bottom of its reflecting surface at the standard's
   * height. A standing mirror stands on the floor at the origin, its panel
   * upright facing `+Z` on two feet running front to back. `face` is the
   * reflecting surface, a surface a person stands before and looks into, its
   * `+Y` out of the glass.
   *
   * @param params The kind, a wall mirror's size and any dimension the author
   *   fixes.
   * @param seed The seed that draws a wall mirror's size when it is not given
   *   and every dimension left free inside its band; absent, the first size and
   *   the middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeMirror.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeMirror.Affordance,
    AutoMovieArchetypeMirror.Dimension
  > {
    return createMirrorArchetype(params, seed);
  }

  /**
   * The kinds of mirror:
   *
   * - `wall`: a framed mirror hung on a wall, one of Bobrick's standard sizes.
   * - `cheval`: a standing mirror on two feet on the floor.
   */
  export type Kind = "wall" | "cheval";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["wall", "cheval"];

  /**
   * The read size names each kind selects from in `SIZES`, `never` for a kind
   * without read sizes.
   */
  export interface IKindSizes {
    /** Bobrick B-290's standard sizes, inches width by height. */
    wall: "18x30" | "18x36" | "24x30" | "24x36" | "24x48" | "24x60" | "24x72";

    /** A standing mirror has no read size names. */
    cheval: never;
  }

  /** A wall mirror's standard sizes, inches width by height: Bobrick B-290's. */
  export type Size = IKindSizes[Kind];

  /**
   * Each kind's standard sizes with the reflecting surface's width and height
   * each gives, metres, the default first: Bobrick B-290's for a wall mirror; a
   * standing mirror has one read model.
   */
  export const SIZES: Readonly<{
    [K in Kind]?: Readonly<
      Record<IKindSizes[K], Readonly<Partial<Record<Dimension, number>>>>
    >;
  }> = MIRROR_SIZES;

  /**
   * The affordance id: `face`, the reflecting surface, its `+Y` out of the
   * glass.
   */
  export type Affordance = "face";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `width`, `height`: a standing mirror's overall size; a wall mirror's are
   *   its standard size's.
   * - `bottom`: a wall mirror's reflecting surface's bottom edge above the floor.
   * - `frame`: a wall mirror's frame around the glass; `offset`: its face off the
   *   wall.
   * - `depth`: a standing mirror's feet front to back.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "width"
    | "height"
    | "bottom"
    | "frame"
    | "offset"
    | "depth"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = MIRROR_UNITS;

  /**
   * The parameters: the kind, and any free dimension fixed to a value inside
   * its band.
   */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** Which mirror. */
    kind: K;

    /**
     * A wall mirror's standard size; drawn from the seed when absent. A
     * standing mirror has none.
     */
    size?: IKindSizes[K];

    /** The model's id, unique in a scene; `mirror` when absent. */
    id?: string;
  }

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = MIRROR_BANDS;
}
