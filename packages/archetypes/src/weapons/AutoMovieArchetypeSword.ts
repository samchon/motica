import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import { SWORD_BANDS } from "../internal/blade-geometry/SWORD_BANDS";
import { SWORD_MODELS } from "../internal/blade-geometry/SWORD_MODELS";
import { CREATE_SWORD_SHAPES_KINDS } from "../internal/stage-prop-geometry/CREATE_SWORD_SHAPES_KINDS";
import { CREATE_SWORD_SHAPES_NAMES } from "../internal/stage-prop-geometry/CREATE_SWORD_SHAPES_NAMES";
import { CREATE_SWORD_SHAPES_SHAPES } from "../internal/stage-prop-geometry/CREATE_SWORD_SHAPES_SHAPES";
import type { CreateSwordShapesKind } from "../internal/stage-prop-geometry/CreateSwordShapesKind";
import type { ICreateSwordShapesShape } from "../internal/stage-prop-geometry/ICreateSwordShapesShape";
import { SWORD_GRIP } from "../internal/stage-prop-geometry/SWORD_GRIP";
import { SWORD_GUARD } from "../internal/stage-prop-geometry/SWORD_GUARD";
import { SWORD_SEGMENTS } from "../internal/stage-prop-geometry/SWORD_SEGMENTS";
import { SWORD_TAPER } from "../internal/stage-prop-geometry/SWORD_TAPER";
import { SWORD_THICKNESS } from "../internal/stage-prop-geometry/SWORD_THICKNESS";
import { SWORD_UNITS } from "../internal/stage-prop-geometry/SWORD_UNITS";
import { createSwordArchetype } from "../internal/stage-prop-geometry/createSwordArchetype";

/** Public operations for Auto Movie Archetype Sword. */
export namespace AutoMovieArchetypeSword {
  /**
   * A blade held by its hilt: a longsword, an arming sword, a sabre, a katana,
   * a rapier, a dagger or a knife.
   *
   * The weapon stands along `+Y` with its point up and the blade's shoulder,
   * where the guard sits, at the origin; the hilt hangs below. The true edge
   * faces `+Z` and the flats face `+X` and `-X`. A sabre's and a katana's blade
   * curves back toward `-Z`, so the edge is the outside of the curve, and
   * `bladeLength` is the straight line from the shoulder to the point. The
   * blade is `SEGMENTS` flat boxes, each a declared part `blade-<k>` from the
   * guard out, so a contact names the part of the blade that met: the low
   * numbers are the strong, the high the weak.
   *
   * Mass and balance are cited, not derived: the parts carry mass shares that
   * put the centre of mass at the drawn `balance` above the guard, the hilt's
   * parts taking what the blade's taper leaves. `properties` gives the centre
   * and the inertia, and `moment` the inertia about the grip that a cut works
   * against.
   *
   * @param params The kind, the model where the kind has read models, and any
   *   dimension the author fixes.
   * @param seed The seed that picks the model left free and draws every
   *   dimension left free inside its band; absent, the first model and the
   *   middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeSword.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeSword.Affordance,
    AutoMovieArchetypeSword.Dimension
  > {
    return createSwordArchetype(params, seed);
  }

  /**
   * The kind of blade: `longsword`, `armingSword`, `sabre`, `katana`, `rapier`,
   * `dagger` or `knife`, a fighting knife.
   */
  export type Kind = CreateSwordShapesKind;
  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: typeof CREATE_SWORD_SHAPES_KINDS = CREATE_SWORD_SHAPES_KINDS;
  /** Each kind's readable name, such as `arming sword`. */
  export const NAMES: typeof CREATE_SWORD_SHAPES_NAMES = CREATE_SWORD_SHAPES_NAMES;
  /**
   * What a kind of blade is beyond its drawn dimensions: its hands, edges,
   * curve, guard, pommel and hilt mass split.
   */
  export type IShape = ICreateSwordShapesShape;
  /**
   * Each kind's shape. The hands and edges define the kinds; every other number
   * is an estimate that no source gives, except that a katana's curve stands
   * for a sori of about 18 mm and a sabre's for the 1796 pattern's pronounced
   * curve.
   */
  export const SHAPES: typeof CREATE_SWORD_SHAPES_SHAPES = CREATE_SWORD_SHAPES_SHAPES;

  /** How many boxes a blade is laid as. */
  export const SEGMENTS: number = SWORD_SEGMENTS;

  /**
   * A blade's thickness at the guard, metres: an estimate, not read at a
   * source.
   */
  export const THICKNESS: number = SWORD_THICKNESS;

  /**
   * A blade's width and thickness at the point as a fraction of those at the
   * guard: an estimate that stands for profile and distal taper, not read at a
   * source.
   */
  export const TAPER: number = SWORD_TAPER;

  /**
   * A guard's thickness along the blade, metres: an estimate, not read at a
   * source.
   */
  export const GUARD: number = SWORD_GUARD;

  /**
   * A grip's diameter, metres, which is its `aperture`: an estimate, not read
   * at a source.
   */
  export const GRIP: number = SWORD_GRIP;

  /**
   * The affordance ids:
   *
   * - `grip`: the hand or hands on the grip, taken from the `-Z` side, the
   *   frame's `+X` toward the blade; its `length` is the grip between guard and
   *   pommel, so a site along it places one hand under the guard and the other
   *   at the pommel.
   * - `reverseGrip`: the same grip held point down, the frame's `+X` toward the
   *   pommel; a dagger and a knife.
   * - `edge`: the true edge, a `ledge` at the blade's middle facing `+Z`, the way
   *   it cuts, its `length` the blade's.
   * - `falseEdge`: the back edge of a double-edged blade, facing `-Z`.
   * - `flat`: the blade's `+X` flat, which takes a parry or lies against a
   *   target; its width runs along the blade.
   * - `point`: the point, its `+Y` along the blade, the way a thrust goes.
   */
  export type Affordance =
    | "grip"
    | "reverseGrip"
    | "edge"
    | "falseEdge"
    | "flat"
    | "point";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `bladeLength`: from the guard to the point, in a straight line.
   * - `bladeWidth`: the blade's width at the guard.
   * - `hiltLength`: from the guard's blade side to the pommel's end.
   * - `balance`: the point of balance above the guard.
   * - `mass`: kilograms.
   */
  export type Dimension =
    | "bladeLength"
    | "bladeWidth"
    | "hiltLength"
    | "balance"
    | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = SWORD_UNITS;

  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** Albion's Crecy and Regent longswords. */
    longsword: "crecy" | "regent";

    /** Albion's Knight and Poitiers arming swords. */
    armingSword: "knight" | "poitiers";

    /** The 1796 sabre's officer's and trooper's patterns. */
    sabre: "officer" | "trooper";

    /** None: a katana has no read models. */
    katana: never;

    /** None: a rapier has no read models. */
    rapier: never;

    /** None: a dagger has no read models. */
    dagger: never;

    /** None: a knife has no read models. */
    knife: never;
  }

  /**
   * The read models: Albion's Crecy and Regent longswords and Knight and
   * Poitiers arming swords, and the 1796 sabre's officer's and trooper's
   * patterns.
   */
  export type Model = IKindModels[Kind];

  /**
   * The parameters: the kind, the model, and any free dimension fixed to a
   * value inside its band.
   */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** Which blade. */
    kind: K;

    /**
     * Which of the kind's read models; picked from the seed when absent. A
     * katana, a rapier, a dagger and a knife have none.
     */
    model?: IKindModels[K];

    /** The model's id, unique in a scene; `sword` when absent. */
    id?: string;
  }

  /** Each kind's read models whole, the default first. */
  export const MODELS: Readonly<{
    [K in Kind]?: Readonly<
      Record<
        IKindModels[K],
        Readonly<Partial<Record<AutoMovieArchetypeSword.Dimension, number>>>
      >
    >;
  }> = SWORD_MODELS;

  /** The band of each free dimension a model leaves, by kind. */
  export const BANDS: typeof SWORD_BANDS = SWORD_BANDS;
}
