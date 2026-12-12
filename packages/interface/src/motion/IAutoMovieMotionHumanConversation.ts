import type { IAutoMovieRandom } from "../core/IAutoMovieRandom";

/** The turns of a conversation, which its gaze follows. */
export namespace IAutoMovieMotionHumanConversation {
  /** The gaze to plan for one member of an authored group conversation. */
  export interface IGroupGaze {
    /** The participant whose gaze is planned. */
    subject: string;

    /** Distinct nonempty subject ids, including silent listeners. */
    participants: readonly string[];

    /** Speaking spans in film seconds, ordered and without overlap. */
    turns: readonly IGroupTurn[];

    /** The participant's seeded stream. */
    random: IAutoMovieRandom;

    /** The participant's eye height in metres. */
    eyes: number;
  }

  /** One speaking turn. */
  export interface ITurn {
    /** The speaker's subject id. */
    speaker: string;

    /** Film second the turn starts. */
    start: number;

    /** Film second the turn ends. */
    end: number;

    /**
     * Nonempty id unique among these turns. With an anchor, the participant's
     * glance durations and aversions replay independently of edits to other
     * turns. Turns without anchors share the participant's sequential stream.
     *
     * @minLength 1
     */
    anchor?: string;
  }

  /** One speaking span with an explicitly addressed participant. */
  export interface IGroupTurn extends ITurn {
    /** The subject id of the addressee. */
    addressee: string;
  }
}
