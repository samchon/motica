import type { AutoMovieHumanSide } from "../human/AutoMovieHumanSide";
import type { IAutoMovieMotionHumanFoot } from "./IAutoMovieMotionHumanFoot";
import type { IAutoMovieMotionHumanHand } from "./IAutoMovieMotionHumanHand";

/**
 * Play notes on an instrument's keys, strings or fingerboard: a melody, a
 * chord or a whole score on a piano, a harp, a guitar or a cello.
 */
export interface IAutoMovieMotionHumanPlay extends IAutoMovieMotionHumanHand.IMeasureVoice {
  /**
   * End in action seconds, after the last note releases. When absent, the
   * action ends a brief phase after the release, leaving room to lift.
   */
  duration?: number;

  /**
   * A pedal already under the chosen foot. Its press times count from action
   * start. Note onsets still count from the `play` event after the approach.
   */
  pedal?: Omit<IAutoMovieMotionHumanFoot.IPedal, "phases">;

  /** Authored strum approach and release boundaries in score seconds. */
  strums?: readonly IAutoMovieMotionHumanHand.IVoiceStrum[];

  /** A fretted instrument already supported by the player's body. */
  support?: IAutoMovieMotionHumanPlay.ISupport;
}

/** Body supports for a fretted score. */
export namespace IAutoMovieMotionHumanPlay {
  /** The guitar rides a seated thigh or a separately modeled shoulder strap. */
  export type ISupport = ILap | IStrap;

  /** A matched lower rim that bears on a seated player's thigh. */
  export interface ILap {
    type: "lap";
    /** The upper leg the guitar is attached to. */
    side: AutoMovieHumanSide;
    /** The instrument's finite bearing face, with +Y out of the lower rim. */
    site: string;
  }

  /** A separate strap secured at both ends and bearing on a shoulder. */
  export interface IStrap {
    type: "strap";
    /** The strap prop. Both strap and instrument ride the player's chest. */
    strap: string;
    /** The shoulder that takes the strap. */
    side: AutoMovieHumanSide;
    /** The strap's finite shoulder-facing surface. */
    shoulder: string;
    /** Two distinct pairs of registered attachment points. */
    anchors: readonly [IAnchor, IAnchor];
  }

  /** A strap end matched to a named instrument attachment. */
  export interface IAnchor {
    instrument: string;
    strap: string;
  }
}
