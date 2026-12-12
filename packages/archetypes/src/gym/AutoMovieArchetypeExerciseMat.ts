import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { EXERCISE_MAT_BANDS } from "../internal/training-apparatus/EXERCISE_MAT_BANDS";
import { EXERCISE_MAT_KINDS } from "../internal/training-apparatus/EXERCISE_MAT_KINDS";
import { EXERCISE_MAT_SIZES } from "../internal/training-apparatus/EXERCISE_MAT_SIZES";
import { EXERCISE_MAT_UNITS } from "../internal/training-apparatus/EXERCISE_MAT_UNITS";
import { createExerciseMat } from "../internal/training-apparatus/createExerciseMat";

/** Public operations for Auto Movie Archetype Exercise Mat. */
export namespace AutoMovieArchetypeExerciseMat {
  /**
   * The kinds of mat:
   *
   * - `yoga`: a thin yoga mat in a read length.
   * - `gym`: a thicker gym mat of one size.
   */
  export type Kind = "yoga" | "gym";

  /** The affordance ids: `surface`, the mat's top. */
  export type Affordance = "surface";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `length`, `width`, `thickness`: the mat's.
   * - `mass`: kilograms.
   */
  export type Dimension = "length" | "width" | "thickness" | "mass";

  /**
   * The read size names each kind selects from in `SIZES`, `never` for a kind
   * without read sizes.
   */
  export interface IKindSizes {
    /** The Manduka PRO's 71 in and 85 in lengths. */
    yoga: "71in" | "85in";

    /** None: a gym mat has one size. */
    gym: never;
  }

  /** A yoga mat's lengths, Manduka PRO's that it gives a mass for. */
  export type Size = IKindSizes[Kind];

  /**
   * The parameters: the kind, a yoga mat's size, and any free dimension fixed
   * to a value inside its band.
   */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** Which mat. */
    kind: K;

    /**
     * A yoga mat's length; drawn from the seed when absent. A gym mat has one
     * size.
     */
    size?: IKindSizes[K];

    /** The model's id, unique in a scene; `exerciseMat` when absent. */
    id?: string;
  }

  /**
   * An exercise mat laid on the floor: a thin yoga mat or a thicker gym mat.
   *
   * It lies flat, centred over the origin, its length along `Z`. `surface` is
   * its top, where a body lies, kneels or stands for a floor exercise.
   *
   * @param params The kind, a yoga mat's length and any dimension the author
   *   fixes.
   * @param seed The seed that draws a yoga mat's length when it is not given
   *   and every dimension left free inside its band; absent, the first length
   *   and the middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeExerciseMat.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeExerciseMat.Affordance,
    AutoMovieArchetypeExerciseMat.Dimension
  > {
    return createExerciseMat(params, seed);
  }

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = EXERCISE_MAT_KINDS;

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = EXERCISE_MAT_UNITS;

  /**
   * The figures each size fixes, by kind, the default first: the Manduka PRO 6
   * mm at 71 in weighs 7.5 lb (3.4 kg) and at 85 in 4.3 kg (both at the
   * addresses `MANDUKA` gives).
   */
  export const SIZES: Readonly<{
    [K in Kind]?: Readonly<
      Record<IKindSizes[K], Readonly<Partial<Record<Dimension, number>>>>
    >;
  }> = EXERCISE_MAT_SIZES;

  /** The band of each free dimension, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = EXERCISE_MAT_BANDS;
}
