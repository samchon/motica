import type {
  IAutoMovieIntent,
  IAutoMovieMotionHumanSeated,
  IAutoMovieMotionObstacleAperture,
} from "@automovie/interface";
import type { MISSING_COMMANDS } from "../../motions/package/MISSING_COMMANDS";
import type { MotionInventory } from "../../motions/package/MotionInventory";
import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";

/**
 * The scene authoring boundary's types: each action name the site can call
 * paired with its law's own inputs, so the website type check rejects a stale
 * scene input the moment a law changes.
 */
export namespace SceneBuildTypes {
  /** Every name the inventory binds, with its template's own inputs. */
  type Entry = MotionInventory.IActionEntry;

  /** A name the inventory binds. */
  type BoundName = Entry["name"];

  /**
   * A filed missing command's name, which only a scene set aside for its issue
   * may call (`SceneStatus.flaws`).
   */
  type MissingName = keyof typeof MISSING_COMMANDS;

  /** The names a scene can call. */
  export type ActionName = BoundName | MissingName;

  /**
   * The inputs of the template bound under the name alone. A missing
   * command's inputs are free until its template lands, since no law states
   * them yet.
   */
  type LawParams<N extends ActionName> = N extends BoundName
    ? Extract<Entry, IBoundName<N>>["params"]
    : Readonly<Record<string, unknown>>;

  interface IBoundName<Name> {
    name: Name;
  }

  /** An object's seat, resolved by the playground adapter before planning. */
  export interface ISeatReference {
    /** Subject id of the object carrying the seat. */
    $seat: string;

    /** Seat affordance id when the object has several. */
    id?: string;
  }

  /** An object's opening, resolved by the playground adapter before planning. */
  interface IApertureReference {
    /** Subject id of the object carrying the opening. */
    $aperture: string;

    /** Aperture affordance id when the object has several. */
    id?: string;
  }

  /**
   * Give an interface the record shape used for serialization without adding
   * keys.
   */
  type PlainParams<P> = P extends object
    ? keyof P extends never
      ? Record<string, never>
      : { [K in keyof P]: P[K] }
    : never;

  /**
   * Law inputs whose `seat` and `through` also accept the site's object
   * references.
   */
  type ObjectReferences<P> = P extends object
    ? {
        [K in keyof P]: K extends "seat"
          ?
              | P[K]
              | (IAutoMovieMotionHumanSeated.ISeat extends P[K]
                  ? ISeatReference
                  : never)
          : K extends "through"
            ?
                | P[K]
                | (IAutoMovieMotionObstacleAperture extends P[K]
                    ? IApertureReference
                    : never)
            : P[K];
      }
    : never;

  /** An action's law inputs with the object references resolved by the site. */
  export type ActionParams<N extends ActionName> = ObjectReferences<
    PlainParams<LawParams<N>>
  >;

  /** Action names whose law takes no required arguments. */
  export type OptionalActionName = {
    [N in ActionName]: Record<never, never> extends ActionParams<N> ? N : never;
  }[ActionName];

  /** Chain operators applied to an authored action. */
  export interface IActionOptions extends Pick<
    IPlaygroundComposition.IAction,
    "anchor" | "catching" | "sync"
  > {
    /** Where the action is interrupted, in the schedule's tagged form. */
    until?: IAutoMovieIntent.IUntil;

    /** Actions layered over this one after their own inputs have been checked. */
    over?: AuthoredAction[];
  }

  interface IBoundAction<Name extends ActionName> extends IActionOptions {
    name: Name;
    params: ActionParams<Name>;
  }

  /** A built-in or registered action paired with its own law inputs. */
  export type AuthoredAction = {
    [N in ActionName]: IBoundAction<N>;
  }[ActionName];

  /** The mutual law records the site's scenes call, by name. */
  type MutualLaws = typeof MotionInventory.mutuals;

  /** Mutual actions supplied by the installed records used in scene data. */
  type MutualName = keyof MutualLaws;

  /** The role names given by a mutual law. */
  type MutualCast<N extends MutualName> = Parameters<MutualLaws[N]["act"]>[2];

  /** Common inputs given by a mutual law. */
  type MutualParams<N extends MutualName> = PlainParams<
    Parameters<MutualLaws[N]["act"]>[1]
  >;

  interface IBoundMutual<Name extends MutualName> {
    name: Name;
    cast: MutualCast<Name>;
    params: MutualParams<Name>;
  }

  interface IOptionalMutual<Name extends MutualName> extends Omit<IBoundMutual<Name>, "params"> {
    params?: MutualParams<Name>;
  }

  /** A mutual law's name, cast and inputs agreed at authoring. */
  export type MutualArguments = {
    [N in MutualName]: Record<never, never> extends MutualParams<N>
      ? IOptionalMutual<N>
      : IBoundMutual<N>;
  }[MutualName];

  /** A mutual action paired with its cast and common inputs. */
  export type AuthoredMutual = {
    [N in MutualName]: IBoundMutual<N>;
  }[MutualName];

  /** An authored performer whose actions have matching law inputs. */
  export interface IAuthoredPerformer extends Omit<
    IPlaygroundComposition.IPerformer,
    "actions"
  > {
    /** The performer's own action chain. */
    actions: AuthoredAction[];
  }

  /** The authored data before it enters the playground's serializable format. */
  export interface IAuthoredComposition extends Omit<
    IPlaygroundComposition,
    "performers" | "mutuals"
  > {
    /** The people and their law-checked actions. */
    performers: IAuthoredPerformer[];

    /** The law-checked shared actions. */
    mutuals: AuthoredMutual[];
  }
}
