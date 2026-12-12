import type { AutoMovieArchetype } from "../core/AutoMovieArchetype";
import { AutoMovieArchetypeDrawSession } from "../core/AutoMovieArchetypeDrawSession";
import type { IAutoMovieArchetypeBand } from "../core/IAutoMovieArchetypeBand";
import { WEAPON_LOOP_BANDS } from "../internal/costume-fittings/WEAPON_LOOP_BANDS";
import { WEAPON_LOOP_KINDS } from "../internal/costume-fittings/WEAPON_LOOP_KINDS";
import { WEAPON_LOOP_MODELS } from "../internal/costume-fittings/WEAPON_LOOP_MODELS";
import { WEAPON_LOOP_STRAP } from "../internal/costume-fittings/WEAPON_LOOP_STRAP";
import { WEAPON_LOOP_UNITS } from "../internal/costume-fittings/WEAPON_LOOP_UNITS";
import { createWeaponLoopArchetype } from "../internal/costume-fittings/createWeaponLoopArchetype";

/** Public operations for Auto Movie Archetype Weapon Loop. */
export namespace AutoMovieArchetypeWeaponLoop {
  /**
   * A carrier worn on the body (`IHumanProp.worn`) for a club: a belt loop a
   * baton hangs through, or a back sleeve a bat stands in.
   *
   * It stands on its lower end at the origin, its opening straight up along
   * `+Y`: a belt loop is a short square ring under a strap up to the belt, a
   * back sleeve a long square channel with the strap at its middle. `socket` is
   * the opening's top, facing up: the club stands grip up through it, drawn out
   * upward by its grip. `belt` is where the strap meets the wearer, facing the
   * body on `-X`.
   *
   * @param params The kind, a belt loop's ring and any dimension the author
   *   fixes.
   * @param seed The seed that picks the ring left free and draws every
   *   dimension left free inside its band; absent, the first ring and the
   *   middle of each band.
   * @returns The admitted model or independent authored input findings.

   */
  export function create(
    params: AutoMovieArchetypeWeaponLoop.IParams,
    seed?: number,
  ): AutoMovieArchetype.IConstruction<
    AutoMovieArchetypeWeaponLoop.Affordance,
    AutoMovieArchetypeWeaponLoop.Dimension
  > {
    return createWeaponLoopArchetype(params, seed);
  }

  /**
   * The kinds:
   *
   * - `belt`: a belt loop a baton hangs through.
   * - `back`: a back sleeve a bat stands in.
   */
  export type Kind = "belt" | "back";

  /** Every kind, for a caller that reads one at run time. */
  export const KINDS: readonly Kind[] = WEAPON_LOOP_KINDS;

  /** The strap's length, metres, by kind: estimates. */
  export const STRAP: Readonly<Record<Kind, number>> = WEAPON_LOOP_STRAP;

  /**
   * The affordance ids:
   *
   * - `socket`: the opening's top, facing up.
   * - `belt`: where the strap meets the wearer, facing the body on `-X`.
   */
  export type Affordance = "socket" | "belt";

  /**
   * The free dimensions, metres unless stated:
   *
   * - `aperture`: the opening across, inside the walls.
   * - `length`: the walls' height, the ring's or the sleeve's.
   * - `mass`: kilograms.
   */
  export type Dimension = "aperture" | "length" | "mass";

  /** Each dimension's unit, which its band and any model's figure for it share. */
  export const UNITS: Readonly<
    Record<Dimension, AutoMovieArchetypeDrawSession.Unit>
  > = WEAPON_LOOP_UNITS;

  /**
   * The read model names each kind selects from in `MODELS`, `never` for a kind
   * without read models.
   */
  export interface IKindModels {
    /** Safariland's 692S, Rothco's and High Speed Gear's baton rings. */
    belt: "safariland692s" | "rothco" | "highSpeedGear";

    /** None: a back loop has no read models. */
    back: never;
  }

  /**
   * The read baton rings, a belt loop's only: `safariland692s`, Safariland's
   * 692S, `rothco`, Rothco's, and `highSpeedGear`, High Speed Gear's.
   */
  export type Model = IKindModels[Kind];

  /**
   * Each kind's rings whole, the default first, by their opening inside:
   * Safariland 692S 35 mm
   * (https://varusteleka.com/en-us/products/safariland-model-692s-baton-ring-unissued),
   * Rothco 1.5 in
   * (https://rothco.com/product/rothco-two-ring-baton-flashlight-holder) and
   * High Speed Gear 1.5 in
   * (https://www.highspeedgear.com/products/duty-baton-ring-holder); a back
   * sleeve has none.
   */
  export const MODELS: Readonly<{
    [K in Kind]?: Readonly<
      Record<IKindModels[K], Readonly<Partial<Record<Dimension, number>>>>
    >;
  }> = WEAPON_LOOP_MODELS;

  /**
   * The parameters: the kind, a belt loop's ring, and any free dimension fixed
   * to a value inside its band.
   */
  export type IParams = {
    [K in Kind]: IKindParams<K>;
  }[Kind];

  /** One kind's parameters, offering only the models that kind reads. */
  export interface IKindParams<K extends Kind> extends Partial<
    Record<Dimension, number>
  > {
    /** Which carrier. */
    kind: K;

    /**
     * Which of the read rings a belt loop is; picked from the seed when absent.
     * A back sleeve has none.
     */
    model?: IKindModels[K];

    /** The model's id, unique in a scene; `weaponLoop` when absent. */
    id?: string;
  }

  /** The band of each free dimension a ring leaves, by kind. */
  export const BANDS: Readonly<
    Record<Kind, Readonly<Partial<Record<Dimension, IAutoMovieArchetypeBand>>>>
  > = WEAPON_LOOP_BANDS;
}
