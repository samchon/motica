import { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { SHIELD_BANDS } from "../internal/stage-prop-geometry/SHIELD_BANDS";
import { SHIELD_BOARD } from "../internal/stage-prop-geometry/SHIELD_BOARD";
import { SHIELD_BOSS } from "../internal/stage-prop-geometry/SHIELD_BOSS";
import { SHIELD_GRIP } from "../internal/stage-prop-geometry/SHIELD_GRIP";
import { SHIELD_MODELS } from "../internal/stage-prop-geometry/SHIELD_MODELS";
import { SHIELD_UNITS } from "../internal/stage-prop-geometry/SHIELD_UNITS";
import { createShieldArchetype } from "../internal/stage-prop-geometry/createShieldArchetype";

/** Constructs the shield archetype from its recipe. */
export namespace AutoMovieArchetypeShield {
  /**
   * A buckler, round shield or strapped digital stage shield.
   *
   * The board stands on its centre with its face toward `+Z`. The centre-grip
   * variants place the grip behind the boss. The virtual foam variant uses a
   * lateral grip and a rear loop with a separate forearm socket, using the
   * distinction photographed in The Met's Highland Targe (1996.83) and
   * documented by the Pitt Rivers Museum under enarmes. Its lateral rim marks
   * sit on the board's profile. `slung` goes on the model axis at the rearmost
   * depth, with `+Y` toward the wearer and `+X` across the shield.
   *
   * @param params The kind, a buckler's model and any dimension the author
   *   fixes.
   * @param seed The seed that picks the model left free and draws every
   *   dimension left free inside its band; absent, the first model and the
   *   middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeShield.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeShield.Affordance,
    AutoMovieArchetypeShield.Dimension
  > {
    return createShieldArchetype(params, seed);
  }

  /**
   * The kinds of shield: a fist-held `buckler`, a `round` shield and a
   * `strapped` shield worn on the forearm.
   */
  export type Kind = "buckler" | "round" | "strapped";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = ["buckler", "round", "strapped"];

  /**
   * The board's thickness, metres, by kind: a steel plate and a plank board.
   * Estimates, not read at a source.
   */
  export const BOARD: Readonly<Record<Kind, number>> = SHIELD_BOARD;

  /**
   * The boss's radius, metres, which is also half the grip bar's length behind
   * it. An estimate, not read at a source.
   */
  export const BOSS: number = SHIELD_BOSS;

  /**
   * The grip bar's diameter, metres, which is the grip's `aperture`. An
   * estimate, not read at a source.
   */
  export const GRIP: number = SHIELD_GRIP;

  /**
   * The affordance ids:
   *
   * - `grip`: the bar behind the boss, taken by the fist from the `-Z` side, its
   *   length along `+X`.
   * - `face`: the whole front, facing `+Z`, as wide and as high as the diameter.
   * - `boss`: the top of the boss's dome, facing `+Z`.
   * - `rim`: the top of the edge, facing up.
   * - `forearm`: the rear loop's interior on the strapped stage shield.
   * - `rim-negative-x` and `rim-positive-x`: lateral marks on the strapped stage
   *   shield.
   * - `slung`: the shield's rearmost point on its axis, `+Y` toward a wearer
   *   whose back the shield hangs on.
   */
  export type Affordance =
    | "grip"
    | "face"
    | "boss"
    | "rim"
    | "slung"
    | "forearm"
    | "rim-negative-x"
    | "rim-positive-x";

  /**
   * The free dimensions:
   *
   * - `diameter`: across the board, metres.
   * - `mass`: kilograms.
   */
  export type Dimension = "diameter" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SHIELD_UNITS;

  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** The Wallace Collection's bucklers A315 and A316. */
    buckler: "a315" | "a316";

    /** None: a round shield has no read models. */
    round: never;

    /** None: a strapped shield has no read models. */
    strapped: never;
  }

  /**
   * The read bucklers, a buckler's only: `a315` and `a316`, the Wallace
   * Collection's A315 and A316.
   */
  export type Model = IKindModels[Kind];

  /**
   * Each kind's models whole, the default first: A315, about 17.5 in and 3 lb 7
   * oz, and A316, 20.75 in and 3 lb 13 oz (K. Reeves, A Survey of Bucklers at
   * the Wallace Collection,
   * https://nachtanz.org/kjr/a-survey-of-bucklers-wallace-museum.html); a round
   * shield has none.
   */
  export const MODELS: Readonly<{
    [K in Kind]?: Readonly<
      Record<IKindModels[K], Readonly<Partial<Record<Dimension, number>>>>
    >;
  }> = SHIELD_MODELS;

  /**
   * The parameters: the kind, a buckler's model, and any free dimension fixed
   * to a value inside its band.
   */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** Which shield. */
    kind: K;

    /**
     * Which of the read bucklers; picked from the seed when absent. A round
     * shield has none.
     */
    model?: IKindModels[K];

    /** The model's id, unique in a scene; `shield` when absent. */
    id?: string;
  }

  /** The band of each free dimension a model leaves, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = SHIELD_BANDS;
}
