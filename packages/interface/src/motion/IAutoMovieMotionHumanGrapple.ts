import type { IAutoMovieVector3 } from "../geometry/IAutoMovieVector3";
import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionHumanClinch } from "./IAutoMovieMotionHumanClinch";

/**
 * Inputs, presets and outcomes for grappling actions.
 */
export namespace IAutoMovieMotionHumanGrapple {
  /** The scene's story beat, with its provisional screen duration. */
  export type Kind =
    /** Judo shoulder throw, 3.5 s by default. */
    | "seoiNage"
    /** Judo hip throw, 3.8 s. */
    | "oGoshi"
    /** Judo major outer reap, 3.4 s. */
    | "oSotoGari"
    /** Judo forward foot sweep, 3 s. */
    | "deAshiHarai"
    /** Wrestling single-leg takedown, 3.8 s. */
    | "singleLeg"
    /** Wrestling double-leg takedown, 3.6 s. */
    | "doubleLeg"
    /** Greco-Roman upper-body throw, 3.8 s. */
    | "grecoRoman"
    /** Judo hold on the mat, 5 s. */
    | "judoHold"
    /** Wrestling fall to the back, 5 s. */
    | "wrestlingFall"
    /** Mat guard pass, the longest scene, 6 s. */
    | "guardPass"
    /** MMA reset after a mat exchange, 4.2 s. */
    | "mmaReset"
    /** Sumo push-out story beat, 4.5 s. */
    | "oshiDashi"
    /** Sumo force-out story beat, 5 s. */
    | "yoriKiri"
    /** Sumo throw story beat, 4 s. */
    | "uwateNage";

  /** The two parts of a scene played on the same clock. */
  export type Role = "initiator" | "receiver";

  /** Whether a built-in scene shows a floor response or a standing response. */
  export type Outcome = "complete" | "denied";

  /** The kinds with stock screen blocking. */
  export type RehearsedKind = "seoiNage" | "singleLeg";

  /** An actor's independent posture cue. */
  export type Blocking = "hold" | "turn" | "crouch" | "sit" | "back" | "side";

  /** Screen blocking for the two actors at their own marks. */
  export interface IStageBlocking {
    /** The initiating actor's posture cue. */
    initiator: Blocking;

    /** The receiving actor's posture cue. */
    receiver: Blocking;
  }

  /** A shared open-palm picture cue before the actors play their independent blocking. */
  export interface IStageContact {
    /** Which open palm each role brings to the cue. */
    hands: Readonly<Record<Role, AutoMovieHumanSide>>;

    /** Shared world mark in metres. Use the paired meeting's natural mark when absent. */
    at?: IAutoMovieVector3;

    /** Minimum seconds of approach, positive. The actors' shared reach can take longer. */
    approach?: number;

    /**
     * Positive seconds the open palms stay at the mark. Use the meeting's dwell when absent.
     *
     * @exclusiveMinimum 0
     */
    hold?: number;

    /**
     * Positive seconds to return to each actor's entry before the next beat.
     *
     * @exclusiveMinimum 0
     */
    recover: number;
  }

  /** Clock and screen direction shared across the scene. */
  export interface IClock {
    /** Lead side of the staged scene, right when absent. */
    side?: AutoMovieHumanSide;

    /**
     * Seconds of blocking after any palm cue, positive. Absent, each kind
     * takes its provisional length from `Kind`. The accent opens a quarter
     * of the way into the blocking.
     */
    duration?: number;

    /** Optional open-palm picture cue on a shared mark before the blocking. */
    contact?: IStageContact;
  }

  /** Scene with stock blocking and an optional authored replacement. */
  export interface IRehearsedScene extends IClock {
    /** The rehearsed scene to play. */
    kind: RehearsedKind;

    /** The stock response, `complete` when absent. */
    outcome?: Outcome;

    /** Optional cues which replace the stock blocking for both roles. */
    blocking?: IStageBlocking;
  }

  /** A story beat with the director's blocking for both performers. */
  export interface IAuthoredScene extends IClock {
    /** The story beat the author is staging. */
    kind: Exclude<Kind, RehearsedKind>;

    /** The independent role cues authoring this scene. */
    blocking: IStageBlocking;
  }

  /** Settings common to both roles. */
  export type IScene = IRehearsedScene | IAuthoredScene;

  /** Cast data attached to each occurrence of a shared scene. */
  export interface ICast {
    /** The actor's part in the paired scene. */
    role: Role;

    /** The other actor's subject in the same performance. */
    partner: string;
  }

  /** One actor's action in a shared grappling scene. */
  export type IParams = IScene & ICast;

  /**
   * A clinch preset: the grip and the hold a named clinch fixes, such as judo's
   * grip (kumikata) for a throw. Spread into `clinch`'s parameters with the
   * partner; each value means what the clinch's member of the same name does.
   */
  export interface IClinchPreset {
    /** The grip, as `IAutoMovieMotionHumanClinch.IParams.grip`. */
    grip: IAutoMovieMotionHumanClinch.Grip;

    /** Seconds the grip is held, as `IAutoMovieMotionHumanClinch.IParams.hold`. */
    hold: number;
  }

  /**
   * The parameters a clinch row leaves to the composition: the clinch's
   * parameters without the grip and the hold its preset fixes.
   */
  export type IClinchRow = Omit<
    IAutoMovieMotionHumanClinch.IParams,
    keyof IClinchPreset
  >;
}
