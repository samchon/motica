import type { IPlaygroundComposition } from "../../playground/structures/IPlaygroundComposition";

/**
 * One applied scene the site plays: who is in it, what is placed in it, what
 * they do, and the takes that replay it with other seeds, bodies or skill.
 *
 * A scene is data. The gallery lists a scene that plays, a page computes
 * each of its takes in the browser when the take's view comes into the
 * window, and the playground opens its composition. A scene marked
 * `refusedUntil` is computed the same way, and each refused take shows the
 * packages' refusal in place of its picture; neither the playground nor a
 * reference page's trial opens it. A composition naming a template, mutual
 * or archetype the packages do not export is a broken record: the gallery's
 * unit suite and the bake fail on it.
 */
export interface IScene {
  /** The route segment of its page, unique among scenes. */
  id: string;

  /** The title a card and the page show. */
  title: string;

  /** One sentence saying what happens. */
  summary: string;

  /** The setting the gallery groups it under. */
  setting: IScene.Setting;

  /** Who is in it: one entry per performer of the composition, in the same order. */
  cast: IScene.ICast[];

  /**
   * What it composes, with every person's starting place and body; null for
   * a planned scene, which the packages cannot compose yet.
   */
  composition: IPlaygroundComposition | null;

  /** The takes, the first one being the scene itself; empty for a planned scene. */
  takes: IScene.ITake[];

  /** Where the camera stands when the scene opens. */
  camera: IScene.ICamera;

  /** Placed emitters that switch on at named instants in the take. */
  practicalLights?: IScene.IPracticalLight[];

  /**
   * The issues it waits on while the installed packages cannot play it;
   * empty for a scene written against what master exports.
   */
  needs: number[];

  /**
   * The issue whose fix lets the packages perform this scene, when they
   * refuse or fail on it today. The scene is built exactly as it should
   * play, and its page shows each refused take's refusal in place of its
   * picture, so a motion the code cannot perform yet is on the site with its
   * reason. An unmarked refusal is shown as an error.
   */
  refusedUntil?: number;

  /** For a planned scene: the pieces it will compose and what it will show. */
  planned?: IScene.IPlanned;

  /** Its place in the landing page's hero, lowest first; not featured when absent. */
  featured?: number;

  /** Played by a page, but not listed in the gallery. */
  hidden?: boolean;
}
export namespace IScene {
  /** A prop's fixed light affordance and the timed action that switches it on. */
  export interface IPracticalLight {
    /** The placed prop's scene id. */
    prop: string;

    /** Its fixed light-emitter affordance. */
    emitter: string;

    /** The performer's action and event that switch it on in the played take. */
    on: IPracticalLightCue;

    /** The on-state point light's colour, a 24-bit sRGB number. */
    color: number;

    /** The on-state point light's intensity, candela. */
    intensity: number;
  }
  /** A named event of one performer's action in the played take. */
  export interface IPracticalLightCue {
    /** The performer. */
    subject: string;

    /** The action's id in the timeline, the first span of that id. */
    action: string;

    /** The action's event name. */
    event: string;
  }

  /** A setting the gallery groups scenes under. */
  export type Setting =
    | "everyday"
    | "street"
    | "sport"
    | "gym"
    | "combat"
    | "partner"
    | "ride"
    | "work"
    | "troops"
    | "entity";

  /** The settings the gallery groups scenes under, in its order; each label of `SETTING_LABELS` names one. */
  export const SETTINGS: readonly Setting[] = [
    "everyday",
    "street",
    "sport",
    "gym",
    "combat",
    "partner",
    "ride",
    "work",
    "troops",
    "entity",
  ];

  /** What the gallery's chips call each setting. */
  export const SETTING_LABELS: Readonly<Record<Setting, string>> = {
    everyday: "Everyday",
    street: "Street",
    sport: "Sport",
    gym: "Gym",
    combat: "Combat",
    partner: "Partner",
    ride: "Riding and vehicles",
    work: "Work",
    troops: "Troops and crowds",
    entity: "Entity motion",
  };

  /** One person of the cast. */
  export interface ICast {
    /** The performer's subject id in the composition. */
    subject: string;

    /** What the person is in the scene, such as "barista" or "fencer". */
    role: string;
  }

  /**
   * One take: the scene's composition with some of its choices changed. A
   * member left out keeps the scene's own choice.
   */
  export interface ITake {
    /** What the take changes, as its label says it: "Seed 2", "Novices". */
    label: string;

    /** The seed every draw starts from. */
    seed?: string;

    /** The body of each named performer, by subject id. */
    bodies?: Record<string, string>;

    /** The skill of each named performer, by subject id. */
    proficiency?: Record<string, IPlaygroundComposition.Proficiency>;
  }

  /** The camera a scene opens with. */
  export interface ICamera {
    /** The named view. */
    view: "three-quarter" | "front" | "side" | "top";

    /** Metres from the middle of the action; framed to fit when absent. */
    distance?: number;
  }

  /** What a planned scene will compose. */
  export interface IPlanned {
    /** The cast and the objects, in words. */
    cast: string;

    /** The pieces the planned issues add, in words. */
    pieces: string;
  }
}
